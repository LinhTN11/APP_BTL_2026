import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, hash, uid } from "./context.js";
import { mediaPath } from "./media.js";
import { object, uuid, str } from "../schemas.js";
import {
  pairDocumentId,
  assertMatchMember,
  endFirestoreMatchRooms,
  requireTransactionSession,
  pagination,
  encodePageCursor,
} from "./matching.js";

const SAFETY_RESOURCES = {
  guides: [
    {
      id: "first-meet",
      title: "An toàn cho buổi gặp đầu tiên",
      summary: "Ưu tiên nơi công cộng, tự chủ phương tiện và chia sẻ kế hoạch với người thân.",
      tips: [
        "Gặp tại quán cà phê hoặc địa điểm công cộng đông người vào ban ngày.",
        "Tự di chuyển đến và về; không để lộ địa chỉ nhà riêng quá sớm.",
        "Sử dụng tính năng Chia sẻ kế hoạch hẹn cho bạn bè hoặc người thân tin cậy.",
      ],
    },
    {
      id: "scam-prevention",
      title: "Phòng tránh lừa đảo tài chính và thông tin cá nhân",
      summary: "Không chuyển tiền, gửi mã OTP hoặc giấy tờ tùy thân cho người mới quen.",
      tips: [
        "Cảnh giác nếu đối phương hối thúc chuyển sang nền tảng khác và rủ đầu tư, tiền ảo.",
        "Tuyệt đối không chia sẻ mã OTP ngân hàng, mật khẩu hay ảnh CCCD/hộ chiếu.",
      ],
    },
  ],
  redFlags: [
    "Yêu cầu chuyển tiền, vay mượn hoặc rủ đầu tư sinh lời nhanh.",
    "Đề nghị cung cấp mã OTP, thông tin thẻ ngân hàng hoặc giấy tờ tùy thân.",
    "Ngôn từ đe dọa, ép buộc gặp riêng hoặc gây áp lực tâm lý.",
  ],
  reportReasons: [
    { code: "harassment", label: "Quấy rối hoặc ngôn từ xúc phạm" },
    { code: "scam", label: "Dấu hiệu lừa đảo tài chính" },
    { code: "impersonation", label: "Giả mạo danh tính" },
    { code: "inappropriate_media", label: "Nội dung hoặc hình ảnh nhạy cảm" },
    { code: "underage", label: "Nghi ngờ chưa đủ 18 tuổi" },
    { code: "uncomfortable", label: "Hành vi khiến tôi không thoải mái" },
  ],
  disclaimer:
    "Tài liệu chỉ mang tính hướng dẫn. Trong tình huống khẩn cấp, hãy liên hệ trực tiếp cơ quan chức năng địa phương (113 / 114 / 115).",
};

function runRuleContentCheck(text: string) {
  const normalized = text.normalize("NFKC").toLowerCase();
  const categories: string[] = [];
  const reasons: string[] = [];
  if (
    /(chuyển khoản|stk|số tài khoản|vay tiền|đầu tư|tiền ảo|crypto|usdt|binance|nạp tiền|hoa hồng|lãi suất)/i.test(
      normalized
    )
  ) {
    categories.push("financial_scam");
    reasons.push("Nội dung nhắc tới chuyển tiền, tài khoản ngân hàng hoặc mời gọi đầu tư.");
  }
  if (/(mã otp|otp|cccd|cmnd|căn cước|mật khẩu|cvv|pin thẻ)/i.test(normalized)) {
    categories.push("sensitive_data_request");
    reasons.push("Nội dung đề cập tới mã OTP, mật khẩu hoặc giấy tờ tùy thân.");
  }
  if (/(đe dọa|tống tiền|ép buộc|bắt buộc phải|làm hại|đánh mày)/i.test(normalized)) {
    categories.push("coercion_or_threat");
    reasons.push("Nội dung có dấu hiệu đe dọa hoặc ép buộc.");
  }
  const flagged = categories.length > 0;
  return {
    flagged,
    severity: (categories.includes("coercion_or_threat") || categories.length >= 2
      ? "high"
      : flagged
      ? "medium"
      : "none") as "none" | "medium" | "high",
    categories,
    reasons,
  };
}

export function normalizePhoneForBlock(raw: string): string {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  const normalized = /^0\d{8,10}$/.test(cleaned)
    ? `+84${cleaned.slice(1)}`
    : cleaned;
  if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
    fail(400, "VALIDATION_ERROR", "Số điện thoại phải theo định dạng E.164 hoặc nội địa hợp lệ");
  }
  return normalized;
}

export function tryContactBlockHash(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const cleaned = raw.replace(/[\s\-().]/g, "");
  const normalized = /^0\d{8,10}$/.test(cleaned)
    ? `+84${cleaned.slice(1)}`
    : cleaned;
  if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) return null;
  return hash(`contact-block:${normalized}`);
}

export function registerFirestoreSafety(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.post(
    "/v1/blocks",
    { schema: { body: object({ targetUserId: uuid }) } },
    async (req) => {
      const { targetUserId } = req.body as any,
        actor = req.actor;
      if (actor === targetUserId)
        fail(422, "SELF_ACTION", "Không thể chọn chính mình");
      const matchId = pairDocumentId(actor, targetUserId);
      const ended = await ctx.db.runTransaction(async (tx) => {
        const [user, block, match] = await tx.getAll(
          ctx.ref("users", targetUserId),
          ctx.ref("blocks", `${actor}_${targetUserId}`),
          ctx.ref("matches", matchId)
        );
        await requireTransactionSession(ctx, tx, actor, req.sessionId);
        if (user.data()?.accountStatus !== "active")
          fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        if (!block.exists)
          tx.create(ctx.ref("blocks", `${actor}_${targetUserId}`), {
            id: targetUserId,
            actorId: actor,
            targetUserId,
            createdAt: ctx.date(),
          });
        // Always touch an active match, the same document used by the send transaction.
        if (match.data()?.status === "active") {
          tx.update(ctx.ref("matches", matchId), {
            status: "ended",
            endedAt: ctx.date(),
            endedReason: "blocked",
          });
          return true;
        }
        return false;
      });
      ctx.cache.invalidatePrefix(`media:${actor}:`);
      ctx.cache.invalidatePrefix(`media:${targetUserId}:`);
      ctx.cache.invalidatePrefix(`discovery:${actor}:`);
      ctx.cache.invalidatePrefix(`discovery:${targetUserId}:`);
      ctx.cache.invalidatePrefix(`matches:${actor}`);
      ctx.cache.invalidatePrefix(`matches:${targetUserId}`);
      if (ended) endFirestoreMatchRooms(ctx, matchId, "blocked");
      return { data: { blocked: true } };
    }
  );
  app.delete<{ Params: { userId: string } }>(
    "/v1/blocks/:userId",
    async (req) => {
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.delete(ctx.ref("blocks", `${req.actor}_${req.params.userId}`));
      });
      ctx.cache.invalidatePrefix(`media:${req.actor}:`);
      ctx.cache.invalidatePrefix(`media:${req.params.userId}:`);
      ctx.cache.invalidatePrefix(`discovery:${req.actor}:`);
      ctx.cache.invalidatePrefix(`discovery:${req.params.userId}:`);
      ctx.cache.invalidatePrefix(`matches:${req.actor}`);
      ctx.cache.invalidatePrefix(`matches:${req.params.userId}`);
      return { data: { blocked: false } };
    }
  );
  app.get("/v1/blocks", async (req) => {
    const { limit, cursor } = pagination(req.query);
    let query = ctx
      .collection("blocks")
      .where("actorId", "==", req.actor)
      .orderBy("createdAt")
      .orderBy("id")
      .limit(limit + 1);
    if (cursor) query = query.startAfter(...cursor);
    const rows = (await query.get()).docs.map((document) => document.data()),
      page = rows.slice(0, limit);
    const profileById = new Map<string, Record<string, any>>();
    if (page.length > 0) {
      const snaps = await ctx.db.getAll(
        ...page.map((row) => ctx.ref("profiles", row.targetUserId))
      );
      for (const snap of snaps) {
        if (snap.exists) {
          profileById.set(snap.id, snap.data()!);
        }
      }
    }
    return {
      data: page.map((row) => {
        const profile = profileById.get(row.targetUserId);
        const mediaIds = (profile?.mediaIds as string[] | undefined) ?? [];
        const hasAvatar = mediaIds.length > 0;
        return {
          targetUserId: row.targetUserId,
          createdAt: row.createdAt,
          displayName: profile?.displayName?.trim() || "Người dùng",
          avatarUrl: hasAvatar
            ? `/v1/blocks/${encodeURIComponent(row.targetUserId)}/avatar`
            : null,
        };
      }),
      meta: {
        nextCursor:
          rows.length > limit && page.length
            ? encodePageCursor(page.at(-1)!)
            : null,
      },
    };
  });
  app.get(
    "/v1/blocks/:userId/avatar",
    { schema: { params: object({ userId: uuid }) } },
    async (req: any, reply) => {
      const blockSnap = await ctx
        .ref("blocks", `${req.actor}_${req.params.userId}`)
        .get();
      if (!blockSnap.exists) {
        return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
      }
      const profileSnap = await ctx
        .ref("profiles", req.params.userId)
        .get();
      const firstMediaId = (
        profileSnap.data()?.mediaIds as string[] | undefined
      )?.[0];
      if (!firstMediaId) {
        return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
      }
      const mediaSnap = await ctx.ref("media", firstMediaId).get();
      const media = mediaSnap.data();
      if (!media || media.userId !== req.params.userId) {
        return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
      }
      const externalUrl =
        typeof media.externalUrl === "string" &&
        media.externalUrl.startsWith("https://res.cloudinary.com/")
          ? media.externalUrl
          : null;
      if (externalUrl) {
        reply.header("Cache-Control", "private, no-store");
        return reply.redirect(externalUrl);
      }
      const path = mediaPath(ctx, media.storageKey);
      try {
        await stat(path);
      } catch {
        return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
      }
      reply.header("Cache-Control", "private, no-store");
      reply.type(media.mime || "image/jpeg");
      return reply.send(createReadStream(path));
    }
  );
  app.post(
    "/v1/reports",
    {
      schema: {
        body: object(
          {
            targetUserId: uuid,
            reasonCode: str(80),
            detail: { type: "string", maxLength: 2000 },
            matchId: uuid,
          },
          ["targetUserId", "reasonCode"]
        ),
      },
    },
    async (req) => {
      const body = req.body as any,
        id = uid();
      if (body.targetUserId === req.actor)
        fail(422, "SELF_ACTION", "Không thể chọn chính mình");
      await ctx.db.runTransaction(async (tx) => {
        const user = (await tx.get(ctx.ref("users", body.targetUserId))).data();
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (user?.accountStatus !== "active")
          fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        if (body.matchId) {
          const match = (await tx.get(ctx.ref("matches", body.matchId))).data();
          assertMatchMember(match, req.actor);
          if (!match.memberIds.includes(body.targetUserId))
            fail(404, "NOT_FOUND", "Không tìm thấy kết nối");
        }
        tx.create(ctx.ref("reports", id), {
          id,
          reporterId: req.actor,
          targetUserId: body.targetUserId,
          matchId: body.matchId ?? null,
          reasonCode: body.reasonCode,
          detail: body.detail ?? null,
          status: "received",
          createdAt: ctx.date(),
        });
      });
      return { data: { id, status: "received" } };
    }
  );
  app.get("/v1/reports", async (req) => {
    const { limit, cursor } = pagination(req.query);
    const snap = await ctx
      .collection("reports")
      .where("reporterId", "==", req.actor)
      .get();
    let rows = snap.docs
      .map((doc) => doc.data())
      .sort(
        (a, b) =>
          String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) ||
          String(a.id ?? "").localeCompare(String(b.id ?? ""))
      );
    if (cursor) {
      const [cTime, cId] = cursor;
      rows = rows.filter(
        (r) =>
          String(r.createdAt ?? "") > String(cTime) ||
          (String(r.createdAt ?? "") === String(cTime) &&
            String(r.id ?? "") > String(cId))
      );
    }
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => ({
        id: row.id,
        targetUserId: row.targetUserId,
        matchId: row.matchId ?? null,
        reasonCode: row.reasonCode,
        status: row.status,
        createdAt: row.createdAt,
      })),
      meta: {
        nextCursor:
          rows.length > limit && page.length
            ? encodePageCursor(page.at(-1)!)
            : null,
      },
    };
  });
  app.get("/v1/safety/resources", async () => ({
    data: SAFETY_RESOURCES,
  }));
  app.post(
    "/v1/safety/content-check",
    {
      schema: {
        body: object(
          {
            text: str(2000),
            useAi: { type: "boolean" },
            consent: { type: "boolean" },
          },
          ["text"]
        ),
      },
    },
    async (req) => {
      const body = req.body as {
        text: string;
        useAi?: boolean;
        consent?: boolean;
      };
      const rule = runRuleContentCheck(body.text);
      let mode: "rule" | "ai" | "demo" = "rule";
      let aiFallback = false;
      let flagged = rule.flagged;
      let severity = rule.severity;
      const categories = [...rule.categories];
      const reasons = [...rule.reasons];

      if (body.useAi) {
        if (body.consent !== true) {
          fail(
            400,
            "CONSENT_REQUIRED",
            "Cần xác nhận đồng ý trước khi phân tích nội dung bằng AI"
          );
        }
        if (ctx.aiProvider) {
          try {
            const completion = await ctx.aiProvider.complete({
              jsonMode: true,
              maxTokens: 220,
              temperature: 0.2,
              messages: [
                {
                  role: "system",
                  content:
                    'Bạn là bộ phân loại rủi ro lừa đảo/quấy rối cho ứng dụng hẹn hò tiếng Việt. Chỉ trả JSON hợp lệ dạng {"flagged":boolean,"severity":"none"|"medium"|"high","reason":string}. Không tự kết luận khóa tài khoản.',
                },
                {
                  role: "user",
                  content: `Đánh giá đoạn văn bản sau:\n${body.text.slice(0, 1200)}`,
                },
              ],
            });
            const rawContent = completion.content
              .trim()
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/, "");
            const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
            const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawContent);
            mode = ctx.aiProvider.mode === "demo" ? "demo" : "ai";
            if (parsed && typeof parsed.flagged === "boolean") {
              flagged = flagged || parsed.flagged;
              if (
                parsed.severity === "high" ||
                (parsed.severity === "medium" && severity === "none")
              ) {
                severity = parsed.severity;
              }
              if (typeof parsed.reason === "string" && parsed.reason.trim()) {
                reasons.push(parsed.reason.trim());
              }
            }
          } catch {
            aiFallback = true;
          }
        } else {
          aiFallback = true;
        }
      }

      return {
        data: {
          flagged,
          severity,
          categories,
          reasons,
          guidance: flagged
            ? "Hãy cân nhắc thận trọng; bạn có thể bỏ qua, chặn hoặc gửi báo cáo nếu thấy không an toàn."
            : "Chưa phát hiện dấu hiệu rủi ro rõ rệt theo bộ quy tắc hiện tại.",
          mode,
          aiFallback,
          autoActionTaken: false,
        },
      };
    }
  );
  app.get("/v1/me/contact-blocks", async (req) => {
    const { limit, cursor } = pagination(req.query);
    const snap = await ctx
      .collection("contactBlocks")
      .where("actorId", "==", req.actor)
      .get();
    let rows = snap.docs
      .map((doc) => doc.data())
      .sort(
        (a, b) =>
          String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) ||
          String(a.id ?? "").localeCompare(String(b.id ?? ""))
      );
    if (cursor) {
      const [cTime, cId] = cursor;
      rows = rows.filter(
        (r) =>
          String(r.createdAt ?? "") > String(cTime) ||
          (String(r.createdAt ?? "") === String(cTime) &&
            String(r.id ?? "") > String(cId))
      );
    }
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => ({
        id: row.id,
        hashPrefix: row.hashPrefix,
        label: row.label ?? null,
        createdAt: row.createdAt,
      })),
      meta: {
        nextCursor:
          rows.length > limit && page.length
            ? encodePageCursor(page.at(-1)!)
            : null,
      },
    };
  });
  app.post(
    "/v1/me/contact-blocks",
    {
      schema: {
        body: object({
          consent: { type: "boolean", const: true },
          contacts: {
            type: "array",
            minItems: 1,
            maxItems: 100,
            items: object(
              {
                phone: str(30),
                phoneHash: { type: "string", pattern: "^[a-f0-9]{64}$" },
                label: str(80),
              },
              []
            ),
          },
        }),
      },
    },
    async (req) => {
      const body = req.body as {
        consent: true;
        contacts: Array<{ phone?: string; phoneHash?: string; label?: string }>;
      };
      const prepared = body.contacts.map((item) => {
        if (!item.phone && !item.phoneHash) {
          fail(400, "VALIDATION_ERROR", "Mỗi liên hệ cần phone hoặc phoneHash");
        }
        const phoneHash = item.phone
          ? hash(`contact-block:${normalizePhoneForBlock(item.phone)}`)
          : item.phoneHash!.toLowerCase();
        return {
          docId: `${req.actor}_${phoneHash}`,
          phoneHash,
          hashPrefix: phoneHash.slice(0, 8),
          label: item.label?.trim() || null,
        };
      });

      const saved = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const existingDocs = await tx.getAll(
          ...prepared.map((item) => ctx.ref("contactBlocks", item.docId))
        );
        const nowIso = ctx.date();
        const records = [];
        for (let i = 0; i < prepared.length; i++) {
          const item = prepared[i];
          const existing = existingDocs[i].data();
          if (existing) {
            records.push({
              id: existing.id,
              hashPrefix: existing.hashPrefix,
              label: existing.label ?? null,
              createdAt: existing.createdAt,
            });
          } else {
            const id = uid();
            tx.create(ctx.ref("contactBlocks", item.docId), {
              id,
              actorId: req.actor,
              phoneHash: item.phoneHash,
              hashPrefix: item.hashPrefix,
              label: item.label,
              createdAt: nowIso,
            });
            records.push({
              id,
              hashPrefix: item.hashPrefix,
              label: item.label,
              createdAt: nowIso,
            });
          }
        }
        return records;
      });
      return {
        data: {
          added: saved.length,
          items: saved,
          notice: "Chỉ lưu mã băm một chiều theo consent; không lưu số điện thoại thô và không dò tài khoản người dùng khác.",
        },
      };
    }
  );
  app.delete<{ Params: { id: string } }>(
    "/v1/me/contact-blocks/:id",
    async (req) => {
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const snap = await tx.get(
          ctx.collection("contactBlocks").where("actorId", "==", req.actor).where("id", "==", req.params.id).limit(1)
        );
        if (snap.empty) {
          fail(404, "NOT_FOUND", "Không tìm thấy mục chặn liên hệ");
        }
        tx.delete(snap.docs[0].ref);
      });
      return { data: { deleted: true } };
    }
  );

  // F20: Personal Safety Keywords (S36)
  app.get("/v1/me/safety-keywords", async (req) => {
    const snap = await ctx
      .collection("safetyKeywords")
      .where("actorId", "==", req.actor)
      .get();
    const sorted = snap.docs
      .map((doc) => doc.data())
      .sort(
        (a, b) =>
          String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) ||
          String(a.id ?? "").localeCompare(String(b.id ?? ""))
      )
      .slice(0, 50);
    return {
      data: sorted.map((d) => ({
        id: d.id,
        keyword: d.keyword,
        createdAt: d.createdAt,
      })),
    };
  });

  app.post(
    "/v1/me/safety-keywords",
    {
      schema: {
        body: object({ keyword: str(60) }),
      },
    },
    async (req) => {
      const normalized = (req.body as { keyword: string }).keyword
        .normalize("NFKC")
        .trim()
        .toLowerCase();
      if (!normalized) {
        fail(400, "VALIDATION_ERROR", "Từ khóa không được trống");
      }
      const docId = `${req.actor}_${hash(normalized)}`;
      const saved = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const ref = ctx.ref("safetyKeywords", docId);
        const existing = (await tx.get(ref)).data();
        if (existing) return existing;
        const countSnap = await tx.get(
          ctx
            .collection("safetyKeywords")
            .where("actorId", "==", req.actor)
            .limit(51)
        );
        if (countSnap.size >= 50) {
          fail(422, "LIMIT_REACHED", "Tối đa 50 từ khóa cá nhân");
        }
        const record = {
          id: uid(),
          actorId: req.actor,
          keyword: normalized,
          createdAt: ctx.date(),
        };
        tx.create(ref, record);
        return record;
      });
      return {
        data: {
          id: saved.id,
          keyword: saved.keyword,
          createdAt: saved.createdAt,
        },
      };
    }
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/me/safety-keywords/:id",
    async (req) => {
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const snap = await tx.get(
          ctx
            .collection("safetyKeywords")
            .where("actorId", "==", req.actor)
            .where("id", "==", req.params.id)
            .limit(1)
        );
        if (snap.empty) {
          fail(404, "NOT_FOUND", "Không tìm thấy từ khóa");
        }
        tx.delete(snap.docs[0].ref);
      });
      return { data: { deleted: true } };
    }
  );

  // F21: Account Status & Appeals (S59)
  app.get("/v1/me/account-status", async (req) => {
    const [userDoc, appealsSnap] = await Promise.all([
      ctx.ref("users", req.actor).get(),
      ctx
        .collection("appeals")
        .where("userId", "==", req.actor)
        .get(),
    ]);
    const user = userDoc.data();
    const accountStatus = String(user?.accountStatus ?? "active");
    return {
      data: {
        accountStatus,
        restricted: accountStatus !== "active",
        reason: user?.restrictionReason ?? null,
        canAppeal: accountStatus !== "active",
        appeals: appealsSnap.docs
          .map((d) => d.data())
          .sort(
            (a, b) =>
              String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) ||
              String(a.id ?? "").localeCompare(String(b.id ?? ""))
          )
          .slice(0, 20),
      },
    };
  });

  app.post(
    "/v1/me/appeals",
    {
      schema: {
        body: object({ reason: str(1000) }),
      },
    },
    async (req) => {
      const reason = (req.body as { reason: string }).reason.trim();
      if (!reason) {
        fail(400, "VALIDATION_ERROR", "Nội dung khiếu nại không được trống");
      }
      const id = uid();
      const record = {
        id,
        userId: req.actor,
        reason,
        status: "received",
        createdAt: ctx.date(),
      };
      await ctx.db.runTransaction(async (tx) => {
        const [sessionDoc, userDoc] = await tx.getAll(
          ctx.ref("sessions", req.sessionId),
          ctx.ref("users", req.actor)
        );
        const session = sessionDoc.data();
        const user = userDoc.data();
        const statusOk =
          ctx.availableUser(user) ||
          (user?.accountStatus === "restricted" &&
            (ctx.config.demoMode || (!user.demoAccount && user.mode !== "demo")));
        if (
          !session ||
          session.userId !== req.actor ||
          session.revokedAt !== null ||
          session.expiresAt <= ctx.config.now() ||
          !statusOk ||
          (!ctx.config.demoMode && session.mode === "demo")
        ) {
          fail(401, "SESSION_EXPIRED", "Phiên đăng nhập không còn hiệu lực");
        }
        tx.create(ctx.ref("appeals", id), record);
      });
      return { data: record };
    }
  );
}
