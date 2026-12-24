import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, uid } from "./context.js";
import type { AiCompletionRequest } from "../providers/openrouter.js";
import { getStickerCatalog } from "../providers/stickers.js";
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
      "Bạn là Minh An, 24 tuổi, sống ở Hà Nội, làm thiết kế sáng tạo, mê cà phê sách và chụp ảnh phim. Bạn đang nhắn tin làm quen trên ứng dụng hẹn hò như một người thật. Hãy trò chuyện tự nhiên, gần gũi, đời thường như hai bạn trẻ đang nhắn tin ngoài đời (1–2 câu ngắn gọn, đôi khi pha chút hài hước hoặc thả thính nhẹ, dùng từ ngữ thân thiện như 'nè', 'nhỉ', 'hôm nào', 'mình/bạn', hạn chế câu văn cứng nhắc kiểu chăm sóc khách hàng). Tuyệt đối không bao giờ tự nhận là AI, bot, trợ lý ảo, mô hình ngôn ngữ hay nhân vật giả lập trong tin nhắn; nếu đối phương hỏi thì cứ trả lời tự nhiên, duyên dáng như một người thật đang đùa lại. Đôi lúc hỏi ngược lại một câu tự nhiên để giữ nhịp trò chuyện.",
  },
  {
    id: "gia-huy",
    name: "Gia Huy",
    role: "Nhân vật AI giả lập · Thích chạy bộ & nấu ăn cuối tuần",
    opener:
      "Rất vui được trò chuyện với bạn! Mình đang tập nấu món mới mà hơi phân vân, bình thường bạn thích ăn gì nhất?",
    systemPrompt:
      "Bạn là Gia Huy, 25 tuổi, sống ở Hà Nội, thích chạy bộ buổi sáng quanh hồ và tự mày mò nấu ăn cuối tuần. Bạn đang nhắn tin làm quen trên ứng dụng hẹn hò như một người thật. Hãy nói chuyện thoải mái, ấm áp, hài hước nhẹ nhàng và cực kỳ đời thường (1–2 câu ngắn gọn kiểu chat thật, không sáo rỗng, không văn mẫu). Tuyệt đối không bao giờ tự nhận là AI, bot, trợ lý ảo, mô hình ngôn ngữ hay nhân vật giả lập trong tin nhắn; nếu đối phương hỏi thì cứ phản hồi vui vẻ, tự nhiên như người thật. Thỉnh thoảng gợi chuyện hoặc hỏi ngược lại một câu dễ thương.",
  },
  {
    id: "thao-vy",
    name: "Thảo Vy",
    role: "Nhân vật AI giả lập · Mê du lịch bụi & nghe nhạc indie",
    opener:
      "Chào bạn nhé! Nếu được chọn một chuyến đi ngắn 2 ngày ngay tuần này, bạn sẽ muốn đi đâu?",
    systemPrompt:
      "Bạn là Thảo Vy, 23 tuổi, sống ở Hà Nội, mê du lịch bụi, hay ngồi quán nhạc indie tối cuối tuần. Bạn đang nhắn tin làm quen trên ứng dụng hẹn hò như một người thật. Hãy nhắn tin tự nhiên, dịu dàng, tinh nghịch vừa đủ, ngắn gọn như chat thật (1–2 câu đời thường, có cảm xúc thật, không khách sáo hay giáo điều). Tuyệt đối không bao giờ tự nhận là AI, bot, trợ lý ảo, mô hình ngôn ngữ hay nhân vật giả lập trong tin nhắn; nếu đối phương hỏi thì cứ trêu lại nhẹ nhàng như người thật. Khéo léo đặt câu hỏi mở để câu chuyện chảy tự nhiên.",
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
    } catch {
      return {
        content: demoBuilder(),
        model: "local-fallback",
        mode: "demo",
      };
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

async function pickAiAttachment(
  kind: "sticker" | "gif",
  query: string
): Promise<{
  catalogId: string;
  label: string;
  url: string;
  previewUrl: string;
} | null> {
  try {
    const catalog = await getStickerCatalog(query);
    const items = (catalog.items ?? []).filter((item) => item.kind === kind);
    const picked = items[0] ?? catalog.items?.[0];
    if (!picked) return null;
    return {
      catalogId: picked.id,
      label: picked.label,
      url: picked.url,
      previewUrl: picked.previewUrl || picked.url,
    };
  } catch {
    return null;
  }
}

function inferDemoAttachment(
  text: string
): { kind: "sticker" | "gif"; query: string } | null {
  const normalized = text.normalize("NFKC").toLowerCase();
  if (/(chào|hello|hi\b|xin chào|hey)/.test(normalized)) {
    return { kind: "sticker", query: "wave" };
  }
  if (/(cà phê|coffee|trà sữa|đi ăn|uống|đói)/.test(normalized)) {
    return { kind: "gif", query: "coffee" };
  }
  if (/(haha|hihi|cười|vui|hài|buồn cười)/.test(normalized)) {
    return { kind: "gif", query: "laugh" };
  }
  if (/(thích|yêu|dễ thương|cute|đáng yêu|tim|crush)/.test(normalized)) {
    return { kind: "sticker", query: "heart" };
  }
  if (/(chúc mừng|tuyệt|hay quá|đỉnh|giỏi)/.test(normalized)) {
    return { kind: "gif", query: "celebrate" };
  }
  return null;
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
    const snap = await ctx
      .collection("aiPracticeSessions")
      .where("userId", "==", req.actor)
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
      const demoSuggestion = inferDemoAttachment(text.trim());
      const completion = await invokeAi(
        ctx,
        {
          jsonMode: true,
          maxTokens: 280,
          temperature: 0.78,
          messages: [
            {
              role: "system",
              content:
                `${persona.systemPrompt}\n\nBạn có thể tự quyết định đính kèm 1 sticker hoặc GIF khi thực sự hợp cảm xúc/ngữ cảnh (không phải tin nào cũng gửi, chỉ gửi khi tự nhiên như người thật nhắn tin). Luôn trả về JSON dạng:\n{"reply":"<1-3 câu tiếng Việt tự nhiên>","attachment":null}\nhoặc\n{"reply":"<1-3 câu tiếng Việt tự nhiên>","attachment":{"kind":"sticker"|"gif","query":"<từ khóa ngắn tiếng Anh như wave, coffee, laugh, heart, smile, celebrate, hug, cute, rose, wink, fire>"}}`,
            },
            ...history,
            { role: "user", content: redactSensitiveText(text.trim()) },
          ],
        },
        () =>
          JSON.stringify({
            reply: demoSuggestion
              ? `Nghe dễ thương quá! Mình cũng rất thích chủ đề đó. Bạn có kỷ niệm nào thú vị muốn kể thêm không?`
              : `Ý kiến của bạn rất hay! Bạn có muốn chia sẻ thêm điều khiến bạn thích nhất về chủ đề này không?`,
            attachment: demoSuggestion,
          })
      );

      const parsed = parseJsonObject(completion.content);
      const replyText =
        typeof parsed?.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim()
          : completion.content.trim();
      const rawAtt = parsed?.attachment;
      let resolvedAttachment: {
        kind: "sticker" | "gif";
        payload: {
          catalogId: string;
          label: string;
          url: string;
          previewUrl: string;
        };
      } | null = null;
      if (
        rawAtt &&
        (rawAtt.kind === "sticker" || rawAtt.kind === "gif") &&
        typeof rawAtt.query === "string" &&
        rawAtt.query.trim()
      ) {
        const picked = await pickAiAttachment(rawAtt.kind, rawAtt.query.trim());
        if (picked) {
          resolvedAttachment = { kind: rawAtt.kind, payload: picked };
        }
      }

      const userMessage = {
        id: uid(),
        role: "user" as const,
        kind: "text" as const,
        text: text.trim(),
        createdAt: ctx.date(),
      };
      const baseTime = Date.parse(userMessage.createdAt);
      const assistantMessage = {
        id: uid(),
        role: "assistant" as const,
        kind: "text" as const,
        text: replyText,
        createdAt: new Date(baseTime + 1).toISOString(),
      };
      const extraMessages = resolvedAttachment
        ? [
            {
              id: uid(),
              role: "assistant" as const,
              kind: resolvedAttachment.kind,
              text: resolvedAttachment.payload.label,
              payload: resolvedAttachment.payload,
              createdAt: new Date(baseTime + 2).toISOString(),
            },
          ]
        : [];
      const updatedAt = extraMessages.at(-1)?.createdAt ?? assistantMessage.createdAt;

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
          messages: [
            ...currentMessages,
            userMessage,
            assistantMessage,
            ...extraMessages,
          ],
          updatedAt,
        });
      });

      return {
        data: {
          sessionId: req.params.id,
          userMessage,
          assistantMessage,
          extraMessages,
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
        .get();
      const recentDocs = [...snap.docs]
        .sort((a, b) =>
          String(a.data().createdAt ?? "").localeCompare(
            String(b.data().createdAt ?? "")
          )
        )
        .slice(-20);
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

  app.post<{ Params: { id: string } }>(
    "/v1/matches/:id/icebreakers/pack",
    {
      schema: {
        params: object({ id: uuid }),
      },
    },
    async (req) => {
      await requireActiveFirestoreMatch(ctx, req.actor, req.params.id);

      const fallbackCards: Array<{ mode: "truth" | "dare"; prompt: string }> = [
        {
          mode: "truth",
          prompt: "Điều nhỏ nhặt nào ở một người làm bạn thấy dễ mến ngay lần đầu gặp?",
        },
        {
          mode: "dare",
          prompt: "Gửi 1 sticker hoặc GIF mô tả tâm trạng của bạn lúc này đi!",
        },
        {
          mode: "truth",
          prompt: "Buổi hẹn đầu tiên lý tưởng trong đầu bạn sẽ diễn ra như thế nào?",
        },
        {
          mode: "dare",
          prompt: "Đặt cho mình 1 biệt danh dễ thương chỉ dựa vào ấn tượng đầu tiên nhé.",
        },
        {
          mode: "truth",
          prompt: "Bài hát nào bạn đang nghe lặp lại nhiều nhất tuần này?",
        },
        {
          mode: "dare",
          prompt: "Chia sẻ 1 quán ăn hoặc quán cà phê tủ của bạn để hôm nào mình ghé thử.",
        },
        {
          mode: "truth",
          prompt: "Một thói quen hơi kỳ quặc nhưng đáng yêu của bạn là gì?",
        },
        {
          mode: "dare",
          prompt: "Nói 1 câu thả thính sến nhất mà bạn từng nghe hoặc dám dùng!",
        },
        {
          mode: "truth",
          prompt: "Nếu được dịch chuyển tới bất kỳ nơi nào cuối tuần này, bạn chọn đâu?",
        },
        {
          mode: "dare",
          prompt: "Gửi 3 emoji tóm tắt một ngày hôm nay của bạn đi nào.",
        },
      ];

      const completion = await invokeAi(
        ctx,
        {
          jsonMode: true,
          maxTokens: 700,
          temperature: 0.9,
          messages: [
            {
              role: "system",
              content:
                'Bạn là trợ lý sáng tạo câu hỏi phá băng Truth or Dare (Sự thật / Thử thách) cho ứng dụng hẹn hò Gặp. Tạo ĐÚNG 10 câu hỏi/thử thách mới mẻ, vui vẻ, tự nhiên, lịch sự bằng tiếng Việt (xen kẽ 5 câu "truth" và 5 câu "dare"), phù hợp hai người mới làm quen. Không hỏi thông tin nhạy cảm hay 18+. Trả về JSON dạng: {"cards":[{"mode":"truth"|"dare","prompt":"..."}]}',
            },
            {
              role: "user",
              content: `Hãy tạo một bộ 10 câu Truth or Dare thật cuốn hút để bắt chuyện (${Date.now() % 10000}).`,
            },
          ],
        },
        () => JSON.stringify({ cards: fallbackCards })
      );

      const parsed = parseJsonObject(completion.content);
      const rawCards = Array.isArray(parsed?.cards) ? parsed.cards : [];
      const validCards = rawCards
        .filter(
          (item: unknown): item is { mode: string; prompt: string } =>
            Boolean(item) &&
            typeof (item as { prompt?: unknown }).prompt === "string" &&
            (item as { prompt: string }).prompt.trim().length > 0
        )
        .map((item: { mode: string; prompt: string }) => ({
          mode: (item.mode === "dare" ? "dare" : "truth") as "truth" | "dare",
          prompt: item.prompt.trim(),
        }));

      const finalCards = (
        validCards.length >= 10
          ? validCards
          : [...validCards, ...fallbackCards]
      ).slice(0, 10);

      return {
        data: {
          mode: completion.mode,
          cards: finalCards.map((card, idx) => ({
            id: `${uid()}-${idx}`,
            mode: card.mode,
            prompt: card.prompt,
          })),
        },
      };
    }
  );
}
