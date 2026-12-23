import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, uid } from "./context.js";
import type { AiCompletionRequest } from "../providers/openrouter.js";
import { enumString, object, str, uuid } from "../schemas.js";
import {
  complete,
  encodePageCursor,
  pagination,
  requireActiveFirestoreMatch,
  requireTransactionSession,
} from "./matching.js";

export const PRACTICE_PERSONAS = [
  {
    id: "minh-an",
    name: "Minh An",
    role: "Nhân vật AI giả lập · Yêu thích cà phê & chụp ảnh phim",
    opener:
      "Chào bạn! Cuối tuần vừa rồi mình mới thử một quán cà phê sách khá yên tĩnh. Còn bạn thường thư giãn thế nào?",
    systemPrompt:
      "Bạn là Minh An, nhân vật AI hư cấu trong phòng luyện tập giao tiếp của ứng dụng hẹn hò Gặp. Luôn trả lời bằng tiếng Việt tự nhiên, lịch sự, ngắn gọn (1-3 câu), đặt 1 câu hỏi mở nhẹ nhàng. Không xin thông tin cá nhân thật.",
  },
  {
    id: "gia-huy",
    name: "Gia Huy",
    role: "Nhân vật AI giả lập · Thích chạy bộ & nấu ăn cuối tuần",
    opener:
      "Rất vui được trò chuyện với bạn! Mình đang tập nấu món mới mà hơi phân vân, bình thường bạn thích ăn gì nhất?",
    systemPrompt:
      "Bạn là Gia Huy, nhân vật AI hư cấu trong phòng luyện tập giao tiếp của ứng dụng hẹn hò Gặp. Trả lời bằng tiếng Việt thân thiện, tích cực, 1-3 câu, khuyến khích cuộc trò chuyện tiếp tục.",
  },
  {
    id: "thao-vy",
    name: "Thảo Vy",
    role: "Nhân vật AI giả lập · Mê du lịch bụi & nghe nhạc indie",
    opener:
      "Chào bạn nhé! Nếu được chọn một chuyến đi ngắn 2 ngày ngay tuần này, bạn sẽ muốn đi đâu?",
    systemPrompt:
      "Bạn là Thảo Vy, nhân vật AI hư cấu trong phòng luyện tập giao tiếp của ứng dụng hẹn hò Gặp. Trả lời bằng tiếng Việt ấm áp, tự nhiên, 1-3 câu.",
  },
] as const;

const PERSONA_BY_ID = new Map<string, (typeof PRACTICE_PERSONAS)[number]>(
  PRACTICE_PERSONAS.map((persona) => [persona.id, persona])
);

function redactSensitiveText(text: string) {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email đã ẩn]")
    .replace(/(\+?\d[\d\s\-()]{6,}\d)/g, "[số điện thoại đã ẩn]");
}

function parseJsonObject(content: string): Record<string, any> | null {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return { suggestions: parsed };
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        return parsed && typeof parsed === "object" ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractList(content: string, key: "suggestions" | "insights", max = 3): string[] {
  const parsed = parseJsonObject(content);
  const raw = parsed?.[key];
  if (Array.isArray(raw)) {
    const items = raw
      .filter((s: unknown): s is string => typeof s === "string" && !!s.trim())
      .map((s) => s.trim())
      .slice(0, max);
    if (items.length > 0) return items;
  }
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").replace(/^["']|["']$/g, "").trim())
    .filter((line) => line.length >= 6 && !line.startsWith("{") && !line.startsWith("}"));
  return (lines.length > 0 ? lines : [content.trim()]).slice(0, max);
}

async function invokeAi(
  ctx: FirestoreContext,
  request: AiCompletionRequest,
  demoBuilder: () => string
): Promise<{ content: string; model: string; mode: "real" | "demo" }> {
  if (ctx.aiProvider) {
    try {
      return await ctx.aiProvider.complete(request);
    } catch (error) {
      if (ctx.config.demoMode) {
        return {
          content: demoBuilder(),
          model: "demo-template",
          mode: "demo",
        };
      }
      throw error;
    }
  }
  if (ctx.config.demoMode) {
    return {
      content: demoBuilder(),
      model: "demo-template",
      mode: "demo",
    };
  }
  return fail(
    503,
    "PROVIDER_UNAVAILABLE",
    "Chưa cấu hình OpenRouter API key cho tính năng AI"
  );
}

export function registerFirestoreAi(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.post(
    "/v1/ai/openers",
    {
      schema: {
        body: object({
          targetUserId: uuid,
          consent: { type: "boolean", const: true },
        }),
      },
    },
    async (req) => {
      const { targetUserId } = req.body as {
        targetUserId: string;
        consent: true;
      };
      if (targetUserId === req.actor) {
        fail(422, "SELF_ACTION", "Không thể chọn chính mình");
      }
      const [
        ownProfileDoc,
        targetUserDoc,
        targetProfileDoc,
        b1,
        b2,
      ] = await ctx.db.getAll(
        ctx.ref("profiles", req.actor),
        ctx.ref("users", targetUserId),
        ctx.ref("profiles", targetUserId),
        ctx.ref("blocks", `${req.actor}_${targetUserId}`),
        ctx.ref("blocks", `${targetUserId}_${req.actor}`)
      );
      const targetProfile = targetProfileDoc.data();
      if (
        !ctx.availableUser(targetUserDoc.data()) ||
        !targetProfile ||
        targetProfile.visibility !== "public" ||
        b1.exists ||
        b2.exists ||
        !complete(ctx, targetProfile)
      ) {
        return fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
      }
      const ownProfile = ownProfileDoc.data();
      const ownInterests = new Set<string>(
        (ownProfile?.interests ?? []).map((x: string) => x.toLowerCase())
      );
      const sharedInterests = ((targetProfile.interests as string[]) ?? []).filter(
        (item) => ownInterests.has(item.toLowerCase())
      );
      const sharedPoints: string[] = [];
      if (sharedInterests.length > 0) {
        sharedPoints.push(`Cùng thích: ${sharedInterests.join(", ")}`);
      }
      if (
        ownProfile?.datingGoal &&
        ownProfile.datingGoal === targetProfile.datingGoal
      ) {
        sharedPoints.push(`Cùng mục đích: ${targetProfile.datingGoal}`);
      }
      if (sharedPoints.length === 0 && targetProfile.interests?.length) {
        sharedPoints.push(
          `Sở thích nổi bật của đối phương: ${targetProfile.interests
            .slice(0, 3)
            .join(", ")}`
        );
      }

      const targetSummary = {
        displayName: targetProfile.displayName,
        datingGoal: targetProfile.datingGoal,
        interests: (targetProfile.interests ?? []).slice(0, 5),
        bioSnippet: String(targetProfile.bio ?? "").slice(0, 160),
        sharedPoints,
      };

      const completion = await invokeAi(
        ctx,
        {
          jsonMode: true,
          maxTokens: 320,
          temperature: 0.7,
          messages: [
            {
              role: "system",
              content:
                'Bạn là trợ lý gợi ý câu mở lời cho ứng dụng hẹn hò Gặp. Chỉ dùng dữ kiện công khai được cung cấp, không bịa thông tin. Trả về JSON dạng {"suggestions":["...","...","..."]} bằng tiếng Việt tự nhiên, lịch sự, tối đa 3 câu ngắn.',
            },
            {
              role: "user",
              content: `Hồ sơ công khai tối giản: ${JSON.stringify(targetSummary)}`,
            },
          ],
        },
        () =>
          JSON.stringify({
            suggestions: [
              sharedInterests.length
                ? `Chào ${targetProfile.displayName}, mình thấy tụi mình đều thích ${sharedInterests[0]}. Dạo này bạn có hay trải nghiệm gì mới không?`
                : `Chào ${targetProfile.displayName}, phần giới thiệu của bạn rất dễ thương. Cuối tuần này bạn thường làm gì để thư giãn?`,
              `Rất vui được kết nối với ${targetProfile.displayName}! Điều gì khiến bạn hào hứng nhất trong tuần này?`,
              `Chào ${targetProfile.displayName}, mình tò mò chút: sở thích nào khiến bạn có thể nói cả ngày không chán?`,
            ],
          })
      );

      const suggestions = extractList(completion.content, "suggestions", 3);

      return {
        data: {
          mode: completion.mode,
          model: completion.model,
          sharedPoints,
          suggestions,
          autoSent: false,
        },
      };
    }
  );

  app.post(
    "/v1/ai/reply-suggestions",
    {
      schema: {
        body: object(
          {
            matchId: uuid,
            consent: { type: "boolean", const: true },
            tone: enumString(["friendly", "playful", "thoughtful"]),
          },
          ["matchId", "consent"]
        ),
      },
    },
    async (req) => {
      const { matchId, tone = "friendly" } = req.body as {
        matchId: string;
        consent: true;
        tone?: "friendly" | "playful" | "thoughtful";
      };
      await requireActiveFirestoreMatch(ctx, req.actor, matchId);
      const snap = await ctx
        .collection("messages")
        .where("matchId", "==", matchId)
        .orderBy("createdAt")
        .orderBy("id")
        .limit(50)
        .get();

      const contextLines = snap.docs
        .map((doc) => doc.data())
        .filter((msg) => msg.kind === "text" && typeof msg.text === "string")
        .slice(-8)
        .map((msg) => {
          const speaker = msg.senderId === req.actor ? "Bạn" : "Đối phương";
          return `${speaker}: ${redactSensitiveText(msg.text.slice(0, 220))}`;
        });

      const completion = await invokeAi(
        ctx,
        {
          jsonMode: true,
          maxTokens: 320,
          temperature: 0.7,
          messages: [
            {
              role: "system",
              content: `Bạn là trợ lý gợi ý trả lời tin nhắn cho ứng dụng hẹn hò Gặp với giọng điệu ${tone}. Chỉ trả JSON {"suggestions":["...","...","..."]} gồm 3 câu trả lời ngắn bằng tiếng Việt, tôn trọng và tự nhiên.`,
            },
            {
              role: "user",
              content:
                contextLines.length > 0
                  ? `Ngữ cảnh gần nhất:\n${contextLines.join("\n")}`
                  : "Cuộc trò chuyện chưa có tin nhắn nào. Hãy gợi ý 3 câu bắt chuyện mở đầu.",
            },
          ],
        },
        () =>
          JSON.stringify({
            suggestions: [
              "Nghe thú vị quá! Bạn kể thêm một chút về trải nghiệm đó được không?",
              "Trùng hợp ghê, mình cũng rất thích kiểu không khí như vậy vào cuối tuần.",
              "Nếu tuần này rảnh, tụi mình có thể chia sẻ thêm vài gợi ý hay ho nhé!",
            ],
          })
      );

      const suggestions = extractList(completion.content, "suggestions", 3);

      return {
        data: {
          mode: completion.mode,
          model: completion.model,
          suggestions,
          autoSent: false,
        },
      };
    }
  );

  app.get("/v1/ai/practice/personas", async () => ({
    data: {
      isAiSimulation: true,
      notice:
        "Các nhân vật luyện tập đều là AI hư cấu, tách biệt hoàn toàn với người dùng thật và hộp thư Match.",
      personas: PRACTICE_PERSONAS.map(({ id, name, role, opener }) => ({
        id,
        name,
        role,
        opener,
      })),
    },
  }));

  app.post(
    "/v1/ai/practice/sessions",
    {
      schema: {
        body: object({
          personaId: str(40),
        }),
      },
    },
    async (req) => {
      const { personaId } = req.body as { personaId: string };
      const persona = PERSONA_BY_ID.get(personaId);
      if (!persona) {
        return fail(400, "VALIDATION_ERROR", "personaId không hợp lệ");
      }
      const id = uid();
      const nowIso = ctx.date();
      const sessionDoc = {
        id,
        userId: req.actor,
        personaId: persona.id,
        personaName: persona.name,
        isAiSimulation: true,
        messages: [
          {
            id: uid(),
            role: "assistant",
            text: persona.opener,
            createdAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.create(ctx.ref("aiPracticeSessions", id), sessionDoc);
      });
      return { data: sessionDoc };
    }
  );

  app.get("/v1/ai/practice/sessions", async (req) => {
    const { limit, cursor } = pagination(req.query);
    let query = ctx
      .collection("aiPracticeSessions")
      .where("userId", "==", req.actor)
      .orderBy("createdAt")
      .orderBy("id")
      .limit(limit + 1);
    if (cursor) query = query.startAfter(...cursor);
    const rows = (await query.get()).docs.map((doc) => doc.data());
    const page = rows.slice(0, limit);
    return {
      data: page,
      meta: {
        nextCursor:
          rows.length > limit && page.length
            ? encodePageCursor(page.at(-1)!)
            : null,
      },
    };
  });

  app.post<{ Params: { id: string } }>(
    "/v1/ai/practice/sessions/:id/messages",
    {
      schema: {
        body: object({
          text: str(1000),
        }),
      },
    },
    async (req) => {
      const { text } = req.body as { text: string };
      if (!text.trim()) {
        fail(400, "VALIDATION_ERROR", "Tin nhắn luyện tập không được trống");
      }
      const ref = ctx.ref("aiPracticeSessions", req.params.id);
      const existing = (await ref.get()).data();
      if (!existing || existing.userId !== req.actor) {
        return fail(404, "NOT_FOUND", "Không tìm thấy phiên luyện tập");
      }
      const existingMessages: any[] = existing.messages ?? [];
      if (existingMessages.length >= 50) {
        fail(
          429,
          "PRACTICE_LIMIT_REACHED",
          "Phiên luyện tập đã đạt giới hạn 50 tin nhắn; hãy tạo phiên mới"
        );
      }
      const persona = PERSONA_BY_ID.get(existing.personaId) ?? PRACTICE_PERSONAS[0];
      const history = existingMessages.slice(-10).map((m) => ({
        role: (m.role === "assistant" ? "assistant" : "user") as
          | "assistant"
          | "user",
        content: String(m.text ?? ""),
      }));
      const completion = await invokeAi(
        ctx,
        {
          maxTokens: 220,
          temperature: 0.75,
          messages: [
            { role: "system", content: persona.systemPrompt },
            ...history,
            { role: "user", content: redactSensitiveText(text.trim()) },
          ],
        },
        () =>
          `[Phản hồi mô phỏng · ${persona.name}] Ý kiến của bạn rất hay! Bạn có muốn chia sẻ thêm điều khiến bạn thích nhất về chủ đề này không?`
      );

      const userMessage = {
        id: uid(),
        role: "user" as const,
        text: text.trim(),
        createdAt: ctx.date(),
      };
      const assistantMessage = {
        id: uid(),
        role: "assistant" as const,
        text: completion.content,
        createdAt: new Date(Date.parse(userMessage.createdAt) + 1).toISOString(),
      };

      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const snap = (await tx.get(ref)).data();
        if (!snap || snap.userId !== req.actor) {
          return fail(404, "NOT_FOUND", "Không tìm thấy phiên luyện tập");
        }
        const currentMessages: any[] = snap.messages ?? [];
        if (currentMessages.length >= 50) {
          fail(
            429,
            "PRACTICE_LIMIT_REACHED",
            "Phiên luyện tập đã đạt giới hạn 50 tin nhắn"
          );
        }
        tx.update(ref, {
          messages: [...currentMessages, userMessage, assistantMessage],
          updatedAt: assistantMessage.createdAt,
        });
      });

      return {
        data: {
          sessionId: req.params.id,
          userMessage,
          assistantMessage,
          mode: completion.mode,
          model: completion.model,
          isAiSimulation: true,
        },
      };
    }
  );

  app.delete<{ Params: { id: string } }>(
    "/v1/ai/practice/sessions/:id",
    async (req) => {
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const ref = ctx.ref("aiPracticeSessions", req.params.id);
        const doc = (await tx.get(ref)).data();
        if (!doc || doc.userId !== req.actor) {
          fail(404, "NOT_FOUND", "Không tìm thấy phiên luyện tập");
        }
        tx.delete(ref);
      });
      return { data: { deleted: true } };
    }
  );

  app.post(
    "/v1/ai/unmatch-insights",
    {
      schema: {
        body: object({
          consent: { type: "boolean", const: true },
        }),
      },
    },
    async (req) => {
      const snap = await ctx
        .collection("unmatchFeedback")
        .where("actorId", "==", req.actor)
        .orderBy("createdAt")
        .limit(50)
        .get();
      const recentDocs = snap.docs.slice(-20);
      const counts = new Map<string, number>();
      for (const doc of recentDocs) {
        const code = String(doc.data().reasonCode ?? "other");
        counts.set(code, (counts.get(code) ?? 0) + 1);
      }
      const topReasons = [...counts.entries()]
        .map(([reasonCode, count]) => ({ reasonCode, count }))
        .sort((a, b) => b.count - a.count);

      if (topReasons.length === 0) {
        return {
          data: {
            mode: ctx.aiProvider
              ? ctx.aiProvider.mode
              : ctx.config.demoMode
              ? ("demo" as const)
              : ("real" as const),
            model: ctx.aiProvider?.model ?? "rule-empty",
            sampleSize: 0,
            topReasons: [],
            insights: [
              "Bạn chưa có lý do hủy kết nối nào được ghi nhận để phân tích.",
            ],
          },
        };
      }

      const completion = await invokeAi(
        ctx,
        {
          jsonMode: true,
          maxTokens: 260,
          temperature: 0.5,
          messages: [
            {
              role: "system",
              content:
                'Bạn là trợ lý phân tích xu hướng giao tiếp cho ứng dụng hẹn hò Gặp. Chỉ dựa trên thống kê mã lý do ẩn danh sau, trả JSON {"insights":["...","..."]} bằng tiếng Việt mang tính gợi ý cải thiện bộ lọc/giao tiếp; không suy diễn danh tính người khác.',
            },
            {
              role: "user",
              content: `Thống kê lý do hủy kết nối ẩn danh: ${JSON.stringify(topReasons)}`,
            },
          ],
        },
        () =>
          JSON.stringify({
            insights: [
              `Lý do xuất hiện nhiều nhất là "${topReasons[0].reasonCode}" (${topReasons[0].count} lần). Bạn có thể cập nhật mục đích hẹn hò hoặc sở thích để lọc phù hợp hơn.`,
            ],
          })
      );

      const insights = extractList(completion.content, "insights", 4);

      return {
        data: {
          mode: completion.mode,
          model: completion.model,
          sampleSize: recentDocs.length,
          topReasons,
          insights,
        },
      };
    }
  );
}
