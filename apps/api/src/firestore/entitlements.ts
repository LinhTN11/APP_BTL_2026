import type { FastifyInstance } from "fastify";
import type { Transaction } from "firebase-admin/firestore";
import { FirestoreContext, fail, hash, uid } from "./context.js";
import { enumString, object, uuid } from "../schemas.js";
import {
  complete,
  encodePageCursor,
  firestoreMatchDto,
  hasValidProfileMedia,
  missingProfileRequirements,
  pagination,
  pairDocumentId,
  requireActiveFirestoreMatch,
  requireTransactionSession,
  type ProfileRequirement,
} from "./matching.js";

export type PlanTier = "free" | "plus" | "gold";

export interface PlanFeatures {
  advancedFilters: boolean;
  curatedPicks: boolean;
  sentLikes: boolean;
  superLikeDailyQuota: number;
}

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  description: string;
  durationDays: number | null;
  features: PlanFeatures;
}

export const PLAN_CATALOG: readonly PlanDefinition[] = [
  {
    id: "free",
    name: "Miễn phí",
    description: "Khám phá, thích, bỏ qua và trò chuyện cơ bản.",
    durationDays: null,
    features: {
      advancedFilters: false,
      curatedPicks: false,
      sentLikes: false,
      superLikeDailyQuota: 0,
    },
  },
  {
    id: "plus",
    name: "Gặp Plus",
    description: "Mở khóa bộ lọc nâng cao và 1 Super Like mỗi ngày.",
    durationDays: 30,
    features: {
      advancedFilters: true,
      curatedPicks: false,
      sentLikes: false,
      superLikeDailyQuota: 1,
    },
  },
  {
    id: "gold",
    name: "Gặp Gold",
    description:
      "Kế thừa Plus, thêm danh sách lựa chọn gợi ý, xem Like đã gửi và 5 Super Like mỗi ngày.",
    durationDays: 30,
    features: {
      advancedFilters: true,
      curatedPicks: true,
      sentLikes: true,
      superLikeDailyQuota: 5,
    },
  },
];

const PLAN_BY_ID = new Map<PlanTier, PlanDefinition>(
  PLAN_CATALOG.map((plan) => [plan.id, plan])
);

export interface EffectiveEntitlement {
  plan: PlanTier;
  mode: "real" | "demo";
  expiresAt: string | null;
  features: PlanFeatures;
}

export async function getEffectiveEntitlement(
  ctx: FirestoreContext,
  userId: string,
  tx?: Transaction
): Promise<EffectiveEntitlement> {
  const ref = ctx.ref("entitlements", userId);
  const doc = tx ? await tx.get(ref) : await ref.get();
  const data = doc.data();
  const free = PLAN_BY_ID.get("free")!;
  if (!data || (data.plan !== "plus" && data.plan !== "gold")) {
    return { plan: "free", mode: "real", expiresAt: null, features: free.features };
  }
  if (!ctx.config.demoMode && data.mode === "demo") {
    return { plan: "free", mode: "real", expiresAt: null, features: free.features };
  }
  if (typeof data.expiresAt === "string") {
    const expiryMs = Date.parse(data.expiresAt);
    if (!Number.isFinite(expiryMs) || expiryMs <= ctx.config.now()) {
      return {
        plan: "free",
        mode: "real",
        expiresAt: null,
        features: free.features,
      };
    }
  }
  const def = PLAN_BY_ID.get(data.plan as PlanTier)!;
  return {
    plan: def.id,
    mode: data.mode === "demo" ? "demo" : "real",
    expiresAt: typeof data.expiresAt === "string" ? data.expiresAt : null,
    features: def.features,
  };
}

function utcDayKey(nowMs: number) {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function registerFirestoreEntitlements(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/plans", async () => ({
    data: {
      billingMode: ctx.config.demoMode ? "demo" : "unavailable",
      notice: ctx.config.demoMode
        ? "Chế độ emulator/demo: mua gói chỉ cấp quyền mô phỏng, không thu tiền thật."
        : "Thanh toán thật chưa tích hợp trên cloud; chỉ hiển thị danh mục quyền lợi tham khảo.",
      plans: PLAN_CATALOG,
    },
  }));

  app.get("/v1/me/entitlements", async (req) => {
    const entitlement = await getEffectiveEntitlement(ctx, req.actor);
    const dayKey = utcDayKey(ctx.config.now());
    const usage = (
      await ctx.ref("superLikeUsage", `${req.actor}_${dayKey}`).get()
    ).data();
    const used = typeof usage?.count === "number" ? usage.count : 0;
    const quota = entitlement.features.superLikeDailyQuota;
    return {
      data: {
        ...entitlement,
        superLikesUsedToday: used,
        superLikesRemaining: Math.max(0, quota - used),
      },
    };
  });

  app.post(
    "/v1/demo/purchases",
    {
      schema: {
        body: object({
          plan: enumString(["plus", "gold"]),
          clientPurchaseId: uuid,
        }),
      },
    },
    async (req) => {
      if (!ctx.config.demoMode) {
        fail(
          503,
          "PROVIDER_UNAVAILABLE",
          "Mua gói mô phỏng chỉ khả dụng trong chế độ demo/emulator"
        );
      }
      const { plan, clientPurchaseId } = req.body as {
        plan: "plus" | "gold";
        clientPurchaseId: string;
      };
      const def = PLAN_BY_ID.get(plan)!;
      const key = hash(`${req.actor}:${clientPurchaseId}`);
      const purchaseId = uid();
      const nowMs = ctx.config.now();
      const createdAt = new Date(nowMs).toISOString();
      const result = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const keyRef = ctx.ref("demoPurchases", key);
        const existing = (await tx.get(keyRef)).data();
        if (existing) {
          if (existing.plan !== plan) {
            fail(
              409,
              "PURCHASE_RETRY_CONFLICT",
              "clientPurchaseId đã dùng cho gói khác"
            );
          }
          return existing;
        }
        const expiresAt = new Date(
          nowMs + (def.durationDays ?? 30) * 86_400_000
        ).toISOString();
        const record = {
          purchaseId,
          userId: req.actor,
          plan,
          mode: "demo" as const,
          expiresAt,
          createdAt,
        };
        tx.create(keyRef, record);
        tx.set(ctx.ref("entitlements", req.actor), {
          userId: req.actor,
          plan,
          mode: "demo",
          expiresAt,
          updatedAt: createdAt,
        });
        return record;
      });
      return {
        data: {
          purchaseId: result.purchaseId,
          plan: result.plan,
          mode: "demo",
          expiresAt: result.expiresAt,
          features: def.features,
        },
      };
    }
  );

  app.get("/v1/me/curated-picks", async (req) => {
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const limit = queryObj.limit === undefined ? 10 : Number(queryObj.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      fail(400, "VALIDATION_ERROR", "limit phải từ 1 đến 20");
    }
    const entitlement = await getEffectiveEntitlement(ctx, req.actor);
    if (!entitlement.features.curatedPicks) {
      fail(
        403,
        "ENTITLEMENT_REQUIRED",
        "Danh sách lựa chọn gợi ý yêu cầu gói Gặp Gold"
      );
    }
    const ownProfile = (await ctx.ref("profiles", req.actor).get()).data();
    const ownInterests = new Set<string>(
      (ownProfile?.interests ?? []).map((x: string) => x.toLowerCase())
    );
    const candidates: Array<{
      profile: any;
      score: number;
      reasons: string[];
    }> = [];
    let after: [string, string] | null = null;
    let scanned = 0;
    let exhausted = false;
    while (scanned < 200 && !exhausted) {
      let query = ctx
        .collection("users")
        .where("accountStatus", "==", "active")
        .orderBy("createdAt")
        .orderBy("id")
        .limit(Math.min(50, 200 - scanned));
      if (after) query = query.startAfter(...after);
      const snapshot = await query.get();
      if (snapshot.empty) {
        exhausted = true;
        break;
      }
      for (const userDoc of snapshot.docs) {
        const user = userDoc.data();
        const target = userDoc.id;
        scanned++;
        after = [user.createdAt, user.id];
        if (target === req.actor || !ctx.availableUser(user)) continue;
        const docs = await ctx.db.getAll(
          ctx.ref("profiles", target),
          ctx.ref("blocks", `${req.actor}_${target}`),
          ctx.ref("blocks", `${target}_${req.actor}`),
          ctx.ref("swipes", `${req.actor}_${target}`),
          ctx.ref("matches", pairDocumentId(req.actor, target))
        );
        if (docs.slice(1).some((d) => d.exists)) continue;
        const profile = docs[0].data();
        if (!complete(ctx, profile) || profile!.visibility !== "public") continue;
        const dto = await ctx.profile(target);
        if (!(dto.media?.length > 0)) continue;

        let score = 0;
        const reasons: string[] = [];
        const sharedInterests = (dto.interests ?? []).filter((item: string) =>
          ownInterests.has(item.toLowerCase())
        );
        if (sharedInterests.length > 0) {
          score += sharedInterests.length * 3;
          reasons.push(`Chung ${sharedInterests.length} sở thích`);
        }
        if (
          ownProfile?.datingGoal &&
          dto.datingGoal === ownProfile.datingGoal
        ) {
          score += 4;
          reasons.push("Cùng mục đích hẹn hò");
        }
        const ownLifestyle = ownProfile?.lifestyle ?? {};
        const targetLifestyle = dto.lifestyle ?? {};
        for (const key of ["smoking", "drinking", "zodiac"] as const) {
          if (
            ownLifestyle[key] &&
            targetLifestyle[key] &&
            ownLifestyle[key] === targetLifestyle[key]
          ) {
            score += 1;
          }
        }
        if (reasons.length === 0) reasons.push("Hồ sơ công khai đầy đủ");
        candidates.push({ profile: dto, score, reasons });
      }
      if (snapshot.size < 50) exhausted = true;
    }

    candidates.sort((a, b) => b.score - a.score);
    return {
      data: candidates.slice(0, limit),
      meta: { nextCursor: null },
    };
  });

  app.post(
    "/v1/super-likes",
    {
      schema: {
        body: object({
          targetUserId: uuid,
        }),
      },
    },
    async (req) => {
      const { targetUserId } = req.body as { targetUserId: string };
      const actor = req.actor;
      if (actor === targetUserId) {
        fail(422, "SELF_ACTION", "Không thể chọn chính mình");
      }
      const matchId = pairDocumentId(actor, targetUserId);
      const swipeRef = ctx.ref("swipes", `${actor}_${targetUserId}`);
      const dayKey = utcDayKey(ctx.config.now());
      const usageRef = ctx.ref("superLikeUsage", `${actor}_${dayKey}`);

      const result = await ctx.db.runTransaction(async (tx) => {
        const refs = [
          ctx.ref("users", actor),
          ctx.ref("users", targetUserId),
          ctx.ref("profiles", actor),
          ctx.ref("profiles", targetUserId),
          ctx.ref("blocks", `${actor}_${targetUserId}`),
          ctx.ref("blocks", `${targetUserId}_${actor}`),
          ctx.ref("matches", matchId),
          swipeRef,
          ctx.ref("swipes", `${targetUserId}_${actor}`),
          usageRef,
        ];
        const docs = await tx.getAll(...refs);
        const [
          ownUser,
          target,
          ownProfile,
          targetProfile,
          block,
          reverseBlock,
          match,
          swipe,
          reverseSwipe,
          usage,
        ] = docs.map((x) => x.data());

        await requireTransactionSession(ctx, tx, actor, req.sessionId);
        const entitlement = await getEffectiveEntitlement(ctx, actor, tx);
        const quota = entitlement.features.superLikeDailyQuota;
        if (quota <= 0) {
          fail(
            403,
            "ENTITLEMENT_REQUIRED",
            "Super Like yêu cầu gói Gặp Plus hoặc Gold"
          );
        }
        if (!ctx.availableUser(target)) {
          fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        }
        const ownHasMedia = await hasValidProfileMedia(ctx, actor, ownProfile, tx);
        const targetHasMedia = await hasValidProfileMedia(
          ctx,
          targetUserId,
          targetProfile,
          tx
        );
        const ownMissing = missingProfileRequirements(ctx, ownProfile, ownHasMedia);
        if (!ctx.availableUser(ownUser) || ownMissing.length > 0) {
          const labels: Record<ProfileRequirement, string> = {
            displayName: "tên hiển thị",
            dateOfBirth: "ngày sinh đủ 18 tuổi",
            bio: "phần giới thiệu",
            media: "ít nhất 1 ảnh hồ sơ",
          };
          const detail = ownMissing.map((key) => labels[key]).join(", ");
          fail(
            422,
            "PROFILE_INCOMPLETE",
            detail
              ? `Hồ sơ của bạn chưa đầy đủ (thiếu ${detail}). Hãy vào mục Tôi để hoàn thiện trước khi tương tác.`
              : "Hồ sơ của bạn hiện không khả dụng."
          );
        }
        if (
          block ||
          reverseBlock ||
          !complete(ctx, targetProfile, targetHasMedia) ||
          targetProfile?.visibility !== "public"
        ) {
          fail(
            422,
            "PROFILE_UNAVAILABLE",
            "Hồ sơ đối phương hiện không khả dụng hoặc chưa đầy đủ"
          );
        }
        if (match?.status === "ended") {
          fail(409, "MATCH_ENDED", "Kết nối đã kết thúc; không tự match lại");
        }
        if (swipe && swipe.action !== "super_like") {
          fail(409, "SWIPE_CONFLICT", "Đã chọn hồ sơ này");
        }

        const used = typeof usage?.count === "number" ? usage.count : 0;
        if (!swipe && used >= quota) {
          fail(
            429,
            "SUPER_LIKE_QUOTA_EXCEEDED",
            "Bạn đã dùng hết lượt Super Like hôm nay"
          );
        }

        const savedSwipe = swipe ?? {
          id: uid(),
          actorId: actor,
          targetUserId,
          action: "super_like",
          createdAt: ctx.date(),
        };
        const nextUsed = swipe ? used : used + 1;
        if (!swipe) {
          tx.create(swipeRef, savedSwipe);
          tx.set(usageRef, {
            userId: actor,
            day: dayKey,
            count: nextUsed,
            updatedAt: ctx.date(),
          });
        }
        let savedMatch = match;
        if (
          !match &&
          (reverseSwipe?.action === "like" ||
            reverseSwipe?.action === "super_like")
        ) {
          savedMatch = {
            id: matchId,
            memberIds: [actor, targetUserId].sort(),
            status: "active",
            createdAt: ctx.date(),
            endedAt: null,
            lastMessageAt: null,
          };
          tx.create(ctx.ref("matches", matchId), savedMatch);
        }
        return {
          swipeId: savedSwipe.id,
          match: savedMatch,
          created: !match && !!savedMatch,
          superLikesRemaining: Math.max(0, quota - nextUsed),
        };
      });

      if (result.created && result.match) {
        const { authenticate } = await import("./auth.js");
        for (const memberId of result.match.memberIds) {
          try {
            await requireActiveFirestoreMatch(ctx, memberId, matchId);
            for (const socket of ctx.io.sockets.sockets.values()) {
              if (socket.data.userId !== memberId) continue;
              try {
                await authenticate(ctx, socket.data.token);
              } catch {
                socket.disconnect(true);
              }
            }
            ctx.io.to(`user:${memberId}`).emit("match:created", { matchId });
          } catch (error: any) {
            if (!["MATCH_INACTIVE", "NOT_FOUND"].includes(error.code)) throw error;
          }
        }
      }

      return {
        data: {
          swipeId: result.swipeId,
          action: "super_like" as const,
          match: result.match
            ? await firestoreMatchDto(ctx, result.match, actor)
            : null,
          superLikesRemaining: result.superLikesRemaining,
        },
      };
    }
  );

  app.get("/v1/me/sent-likes", async (req) => {
    const entitlement = await getEffectiveEntitlement(ctx, req.actor);
    if (!entitlement.features.sentLikes) {
      fail(
        403,
        "ENTITLEMENT_REQUIRED",
        "Xem danh sách Like đã gửi yêu cầu gói Gặp Gold"
      );
    }
    const { limit, cursor } = pagination(req.query);
    const data: Array<{
      targetProfile: any;
      action: "like" | "super_like";
      createdAt: string;
    }> = [];
    let after = cursor;
    let scanned = 0;
    let exhausted = false;
    let lastProcessedRow: any = null;

    while (data.length < limit && scanned < 200 && !exhausted) {
      let query = ctx
        .collection("swipes")
        .where("actorId", "==", req.actor)
        .orderBy("createdAt")
        .orderBy("id")
        .limit(Math.min(50, 200 - scanned));
      if (after) query = query.startAfter(...after);
      const snapshot = await query.get();
      if (snapshot.empty) {
        exhausted = true;
        break;
      }
      for (const doc of snapshot.docs) {
        const swipe = doc.data();
        scanned++;
        after = [swipe.createdAt, swipe.id];
        lastProcessedRow = swipe;
        if (swipe.action !== "like" && swipe.action !== "super_like") continue;
        const target = swipe.targetUserId as string;
        const [userDoc, profileDoc, block1, block2] = await ctx.db.getAll(
          ctx.ref("users", target),
          ctx.ref("profiles", target),
          ctx.ref("blocks", `${req.actor}_${target}`),
          ctx.ref("blocks", `${target}_${req.actor}`)
        );
        const profile = profileDoc.data();
        if (
          block1.exists ||
          block2.exists ||
          !ctx.availableUser(userDoc.data()) ||
          !complete(ctx, profile) ||
          profile?.visibility !== "public"
        ) {
          continue;
        }
        const dto = await ctx.profile(target);
        if (!(dto.media?.length > 0)) continue;
        data.push({
          targetProfile: dto,
          action: swipe.action,
          createdAt: swipe.createdAt,
        });
        if (data.length === limit) break;
      }
      if (snapshot.size < Math.min(50, 200)) exhausted = true;
    }

    return {
      data,
      meta: {
        nextCursor:
          !exhausted && lastProcessedRow
            ? encodePageCursor(lastProcessedRow)
            : null,
      },
    };
  });
}
