import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, uid } from "./context.js";
import { enumString, object, str } from "../schemas.js";
import {
  requireActiveFirestoreMatch,
  requireTransactionSession,
} from "./matching.js";

export const MBTI_QUESTIONS = [
  { id: "q01", dimension: "EI", prompt: "Cuối tuần lý tưởng của bạn là:", optionA: "Gặp gỡ bạn bè hoặc đi sự kiện đông vui (E)", optionB: "Ở nhà đọc sách, xem phim một mình (I)" },
  { id: "q02", dimension: "EI", prompt: "Khi vào một nhóm mới, bạn thường:", optionA: "Chủ động bắt chuyện trước (E)", optionB: "Quan sát và đợi người khác mở lời (I)" },
  { id: "q03", dimension: "EI", prompt: "Sau một ngày làm việc căng thẳng, bạn nạp năng lượng bằng cách:", optionA: "Ra ngoài trò chuyện với bạn thân (E)", optionB: "Có không gian yên tĩnh riêng (I)" },
  { id: "q04", dimension: "EI", prompt: "Trong cuộc hẹn đầu tiên, bạn thích:", optionA: "Quán nhộn nhịp, nhiều hoạt động (E)", optionB: "Quán cà phê yên tĩnh dễ tâm sự (I)" },
  { id: "q05", dimension: "EI", prompt: "Bạn cảm thấy thoải mái hơn khi:", optionA: "Nghĩ gì nói nấy trong lúc trao đổi (E)", optionB: "Suy nghĩ kỹ trước khi chia sẻ (I)" },
  { id: "q06", dimension: "EI", prompt: "Khi có tin vui, bạn thường:", optionA: "Kể ngay cho nhiều người xung quanh (E)", optionB: "Chia sẻ riêng với 1–2 người thân nhất (I)" },
  { id: "q07", dimension: "EI", prompt: "Trong các buổi tụ họp đông người, bạn:", optionA: "Càng nói chuyện càng thấy nhiều năng lượng (E)", optionB: "Nhanh thấy mệt và muốn về nghỉ sớm (I)" },

  { id: "q08", dimension: "SN", prompt: "Khi nghe một câu chuyện, bạn chú ý hơn đến:", optionA: "Chi tiết thực tế đã xảy ra (S)", optionB: "Ý nghĩa ẩn sau và khả năng tương lai (N)" },
  { id: "q09", dimension: "SN", prompt: "Khi lên kế hoạch du lịch, bạn ưu tiên:", optionA: "Lịch trình rõ ràng, quán ăn cụ thể (S)", optionB: "Ý tưởng mới lạ, cảm hứng bất chợt (N)" },
  { id: "q10", dimension: "SN", prompt: "Bạn tin tưởng hơn vào:", optionA: "Kinh nghiệm thực tế đã kiểm chứng (S)", optionB: "Trực giác và góc nhìn sáng tạo (N)" },
  { id: "q11", dimension: "SN", prompt: "Trong công việc, bạn thích:", optionA: "Quy trình rõ ràng, từng bước chắc chắn (S)", optionB: "Thử nghiệm cách làm mới (N)" },
  { id: "q12", dimension: "SN", prompt: "Bạn thường mô tả một bộ phim theo hướng:", optionA: "Diễn biến, hình ảnh và bối cảnh (S)", optionB: "Thông điệp và cảm xúc gợi mở (N)" },
  { id: "q13", dimension: "SN", prompt: "Khi học một kỹ năng mới, bạn thích:", optionA: "Làm theo hướng dẫn từng bước cụ thể (S)", optionB: "Hiểu nguyên lý tổng quan rồi tự biến tấu (N)" },
  { id: "q14", dimension: "SN", prompt: "Khi trò chuyện với người mới quen, bạn hay hỏi về:", optionA: "Công việc, thói quen, cuộc sống hằng ngày (S)", optionB: "Ước mơ, quan điểm sống và điều họ trăn trở (N)" },

  { id: "q15", dimension: "TF", prompt: "Khi bạn bè gặp rắc rối, phản xạ đầu tiên của bạn là:", optionA: "Phân tích vấn đề và tìm giải pháp (T)", optionB: "Lắng nghe, đồng cảm và an ủi (F)" },
  { id: "q16", dimension: "TF", prompt: "Khi đưa ra quyết định quan trọng, bạn dựa nhiều vào:", optionA: "Lý lẽ công bằng và dữ kiện (T)", optionB: "Cảm nhận và tác động đến mọi người (F)" },
  { id: "q17", dimension: "TF", prompt: "Trong tranh luận, bạn coi trọng hơn:", optionA: "Sự chính xác và logic (T)", optionB: "Sự hòa hợp và tôn trọng cảm xúc (F)" },
  { id: "q18", dimension: "TF", prompt: "Một lời khen khiến bạn vui nhất là:", optionA: "Bạn giải quyết việc rất thông minh (T)", optionB: "Bạn rất tinh tế và ấm áp (F)" },
  { id: "q19", dimension: "TF", prompt: "Khi góp ý cho người khác, bạn thường:", optionA: "Nói thẳng trọng tâm để sửa nhanh (T)", optionB: "Chọn cách nói nhẹ nhàng để tránh tổn thương (F)" },
  { id: "q20", dimension: "TF", prompt: "Trong một mối quan hệ, bạn dễ bị thu hút bởi người:", optionA: "Thông minh, độc lập và lý trí (T)", optionB: "Tình cảm, biết quan tâm và thấu hiểu (F)" },
  { id: "q21", dimension: "TF", prompt: "Khi xảy ra hiểu lầm, bạn muốn:", optionA: "Làm rõ đúng sai để tránh lặp lại (T)", optionB: "Xoa dịu cảm xúc hai bên trước (F)" },

  { id: "q22", dimension: "JP", prompt: "Với các cuộc hẹn cuối tuần, bạn thích:", optionA: "Chốt giờ và địa điểm từ trước (J)", optionB: "Tùy hứng tới gần giờ mới quyết (P)" },
  { id: "q23", dimension: "JP", prompt: "Bàn làm việc hoặc lịch trình của bạn thường:", optionA: "Gọn gàng, theo danh sách việc cần làm (J)", optionB: "Linh hoạt theo cảm hứng từng lúc (P)" },
  { id: "q24", dimension: "JP", prompt: "Khi có deadline, bạn thường:", optionA: "Làm sớm để yên tâm (J)", optionB: "Nước rút gần hạn mới bùng nổ (P)" },
  { id: "q25", dimension: "JP", prompt: "Bạn cảm thấy dễ chịu hơn khi mọi thứ:", optionA: "Đã được quyết định rõ ràng (J)", optionB: "Vẫn còn mở để lựa chọn thêm (P)" },
  { id: "q26", dimension: "JP", prompt: "Khi kế hoạch đột ngột thay đổi, bạn:", optionA: "Hơi khó chịu vì lệch dự kiến (J)", optionB: "Thấy bình thường, xoay xở theo tình huống (P)" },
  { id: "q27", dimension: "JP", prompt: "Trước một chuyến đi xa, bạn thường:", optionA: "Soạn đồ và đặt vé từ nhiều ngày trước (J)", optionB: "Sát ngày mới xếp đồ nhanh gọn (P)" },
  { id: "q28", dimension: "JP", prompt: "Phong cách sống bạn hướng tới là:", optionA: "Có trật tự, mục tiêu và kế hoạch rõ ràng (J)", optionB: "Tự do, ngẫu hứng và nhiều trải nghiệm mới (P)" },
] as const;

const MBTI_DETAILS: Record<
  string,
  { title: string; summary: string; description: string; traits: string[] }
> = {
  INFP: {
    title: "INFP — Người Lý Tưởng",
    summary: "Nhạy cảm, chân thành và coi trọng kết nối sâu sắc.",
    description:
      "Bạn sống giàu cảm xúc, đề cao sự chân thật và thường tìm kiếm một mối quan hệ có sự đồng điệu về giá trị sống. Trong giao tiếp, bạn lắng nghe tinh tế và trân trọng những cuộc trò chuyện có chiều sâu hơn là xã giao bề mặt.",
    traits: ["Chân thành", "Đồng cảm sâu sắc", "Sáng tạo", "Sống theo giá trị"],
  },
  ENFP: {
    title: "ENFP — Người Truyền Cảm Hứng",
    summary: "Nhiệt huyết, cởi mở và luôn tìm thấy niềm vui mới.",
    description:
      "Bạn mang lại nguồn năng lượng tích cực, tò mò về con người và luôn sẵn sàng khám phá những ý tưởng thú vị. Khi hẹn hò, bạn thích sự tự nhiên, cởi mở và dễ làm người đối diện cảm thấy thoải mái ngay từ lần đầu gặp.",
    traits: ["Nhiệt huyết", "Cởi mở", "Giàu ý tưởng", "Thân thiện"],
  },
  INFJ: {
    title: "INFJ — Người Cố Vấn",
    summary: "Tinh tế, sâu sắc và thích những cuộc trò chuyện có ý nghĩa.",
    description:
      "Bạn có trực giác tốt về cảm xúc người khác, điềm đạm nhưng rất tận tâm với người mình tin tưởng. Bạn coi trọng sự tôn trọng ranh giới, sự chung thủy và những kế hoạch dài hạn rõ ràng.",
    traits: ["Tinh tế", "Sâu sắc", "Tận tâm", "Có tầm nhìn"],
  },
  ENFJ: {
    title: "ENFJ — Người Dẫn Dắt Ấm Áp",
    summary: "Ấm áp, quan tâm và dễ tạo sự gắn kết tự nhiên.",
    description:
      "Bạn chu đáo, biết lắng nghe và thường chủ động chăm lo để buổi gặp gỡ diễn ra suôn sẻ. Trong tình cảm, bạn đề cao sự giao tiếp thẳng thắn nhưng dịu dàng để cả hai cùng tiến bộ.",
    traits: ["Ấm áp", "Chu đáo", "Giao tiếp tốt", "Đáng tin cậy"],
  },
  INTJ: {
    title: "INTJ — Nhà Chiến Lược",
    summary: "Độc lập, rõ ràng và có tầm nhìn dài hạn.",
    description:
      "Bạn suy nghĩ logic, thích sự minh bạch và không ngại nói rõ kỳ vọng của bản thân. Dù bề ngoài có phần điềm tĩnh, một khi đã chọn gắn bó, bạn rất nghiêm túc và chung thủy.",
    traits: ["Độc lập", "Logic", "Nghiêm túc", "Có kế hoạch"],
  },
  ENTJ: {
    title: "ENTJ — Nhà Điều Hành",
    summary: "Quyết đoán, thẳng thắn và thích cùng nhau phát triển.",
    description:
      "Bạn tự tin, có mục tiêu rõ ràng và thích những người bạn đồng hành có chí tiến thủ. Bạn thường chủ động lên lịch hẹn gọn gàng và giải quyết vấn đề trực diện.",
    traits: ["Quyết đoán", "Thẳng thắn", "Chủ động", "Tham vọng"],
  },
  INTP: {
    title: "INTP — Nhà Tư Duy",
    summary: "Tò mò, điềm tĩnh và thích khám phá ý tưởng mới.",
    description:
      "Bạn thích những cuộc trò chuyện thông minh, hài hước theo kiểu tinh tế và tôn trọng không gian riêng của nhau. Bạn cần thời gian để mở lòng, nhưng rất chân thành khi đã tin tưởng.",
    traits: ["Tò mò", "Khách quan", "Tôn trọng riêng tư", "Sáng tạo"],
  },
  ENTP: {
    title: "ENTP — Người Tranh Biện Vui Tính",
    summary: "Hài hước, sắc sảo và luôn sẵn sàng thử điều mới.",
    description:
      "Bạn lanh lợi, thích tung hứng câu chuyện và dễ biến một buổi cà phê bình thường thành cuộc trò chuyện đầy tiếng cười. Bạn bị thu hút bởi sự tự tin và góc nhìn thú vị.",
    traits: ["Hài hước", "Nhanh nhạy", "Thích khám phá", "Linh hoạt"],
  },
  ISFJ: {
    title: "ISFJ — Người Bảo Vệ Chu Đáo",
    summary: "Chu đáo, đáng tin cậy và trân trọng sự quan tâm nhỏ.",
    description:
      "Bạn nhớ rất rõ những chi tiết nhỏ về người mình quý mến và thể hiện tình cảm qua hành động thực tế. Bạn tìm kiếm sự ổn định, an toàn và chân thành.",
    traits: ["Chu đáo", "Ổn định", "Kiên nhẫn", "Ân cần"],
  },
  ESFJ: {
    title: "ESFJ — Người Gắn Kết",
    summary: "Thân thiện, nhiệt tình và thích chăm lo cho người xung quanh.",
    description:
      "Bạn hòa đồng, dễ bắt chuyện và luôn để ý cảm nhận của đối phương trong buổi hẹn. Bạn thích sự rõ ràng, lịch sự và những hoạt động gắn kết cùng nhau.",
    traits: ["Hòa đồng", "Nhiệt tình", "Lịch sự", "Quan tâm"],
  },
  ISTJ: {
    title: "ISTJ — Người Đáng Tin Cậy",
    summary: "Chân thành, ổn định và giữ lời hứa.",
    description:
      "Bạn thực tế, đúng giờ và coi trọng chữ tín trong mọi cam kết. Bạn không hoa mỹ nhưng luôn đem lại cảm giác an tâm và bền vững cho người đồng hành.",
    traits: ["Đúng giờ", "Thực tế", "Trách nhiệm", "Bền bỉ"],
  },
  ESTJ: {
    title: "ESTJ — Người Tổ Chức",
    summary: "Thực tế, rõ ràng và có trách nhiệm.",
    description:
      "Bạn thích mọi thứ mạch lạc từ mục đích hẹn hò đến kế hoạch gặp mặt. Bạn thẳng thắn, bảo vệ người thân và coi trọng sự tôn trọng lẫn nhau.",
    traits: ["Mạch lạc", "Trách nhiệm", "Chủ động", "Đáng tin"],
  },
  ISFP: {
    title: "ISFP — Nghệ Sĩ Dịu Dàng",
    summary: "Dịu dàng, yêu thẩm mỹ và sống trọn khoảnh khắc.",
    description:
      "Bạn tinh tế về gu thẩm mỹ, âm nhạc hoặc ẩm thực và thích những buổi hẹn nhẹ nhàng, không áp lực. Bạn thể hiện sự quan tâm một cách tự nhiên và chân thật.",
    traits: ["Tinh tế", "Dịu dàng", "Yêu nghệ thuật", "Chân thật"],
  },
  ESFP: {
    title: "ESFP — Người Khuấy Động",
    summary: "Vui vẻ, tự nhiên và mang lại năng lượng tích cực.",
    description:
      "Bạn sống hết mình ở hiện tại, thích trải nghiệm quán ngon, sự kiện mới và dễ làm không khí buổi hẹn trở nên sôi nổi. Bạn chân thành và cởi mở.",
    traits: ["Vui vẻ", "Tự nhiên", "Năng động", "Thân thiện"],
  },
  ISTP: {
    title: "ISTP — Người Trải Nghiệm",
    summary: "Bình tĩnh, thực tế và thích trải nghiệm trực tiếp.",
    description:
      "Bạn điềm đạm, khéo léo và thích những hoạt động thực tế như thể thao, du lịch hoặc khám phá quán mới hơn là nói quá nhiều. Bạn tôn trọng sự tự do của cả hai.",
    traits: ["Điềm tĩnh", "Thực tế", "Tự lập", "Linh hoạt"],
  },
  ESTP: {
    title: "ESTP — Người Hành Động",
    summary: "Năng động, linh hoạt và thích những buổi hẹn thú vị.",
    description:
      "Bạn tự tin, nhanh nhạy và thích sự tương tác trực tiếp đầy năng lượng. Bạn dễ thích nghi với tình huống mới và luôn giữ nhịp trò chuyện cuốn hút.",
    traits: ["Năng động", "Tự tin", "Nhanh nhạy", "Thẳng thắn"],
  },
};

const ICEBREAKER_PROMPTS = [
  { mode: "truth", text: "Điều nhỏ nhặt nào có thể làm cả ngày của bạn vui lên?" },
  { mode: "truth", text: "Kỷ niệm du lịch hoặc đi chơi đáng nhớ nhất của bạn là gì?" },
  { mode: "truth", text: "Một thói quen buổi sáng bạn không thể bỏ?" },
  { mode: "truth", text: "Món ăn nào bạn có thể ăn cả tuần không chán?" },
  { mode: "truth", text: "Nếu có 1 ngày không dùng điện thoại, bạn sẽ làm gì?" },
  { mode: "dare", text: "Gửi tên 1 bài hát bạn đang nghe nhiều nhất tuần này." },
  { mode: "dare", text: "Kể 1 sự thật thú vị về bạn chỉ bằng tối đa 10 từ." },
  { mode: "dare", text: "Đề xuất 1 địa điểm cà phê hoặc ăn vặt cho buổi gặp đầu." },
  { mode: "truth", text: "Điều gì ở người đối diện khiến bạn ấn tượng nhanh nhất?" },
  { mode: "truth", text: "Bộ phim hoặc cuốn sách nào bạn muốn giới thiệu cho người mới quen?" },
  { mode: "truth", text: "Cuối tuần bạn thích dậy sớm đi cà phê hay ngủ nướng?" },
  { mode: "dare", text: "Chọn 3 emoji mô tả tâm trạng của bạn hôm nay." },
  { mode: "truth", text: "Kỹ năng mới nào bạn muốn học trong năm nay?" },
  { mode: "truth", text: "Phong cách âm nhạc nào hợp với những tối mưa của bạn?" },
  { mode: "dare", text: "Đặt 1 câu hỏi bất kỳ cho đối phương trả lời thật lòng." },
  { mode: "truth", text: "Bạn thích được lắng nghe hay cùng đi giải tỏa khi stress?" },
  { mode: "truth", text: "Một điều bạn trân trọng nhất ở một mối quan hệ lành mạnh?" },
  { mode: "dare", text: "Chia sẻ món đồ uống ruột của bạn khi đi hẹn." },
  { mode: "truth", text: "Nếu chọn một thành phố để sống thử 1 tháng, bạn chọn đâu?" },
  { mode: "truth", text: "Điều gì khiến một buổi hẹn đầu trở nên thoải mái với bạn?" },
] as const;

export function registerFirestorePersonalization(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  // F14: MBTI Quiz (S26-S27)
  app.get("/v1/personality/quiz", async () => ({
    data: {
      version: "mbti-v2",
      disclaimer:
        "Trắc nghiệm tính cách chỉ mang tính tham khảo giao tiếp, không phải chẩn đoán tâm lý.",
      questions: MBTI_QUESTIONS,
    },
  }));

  app.post(
    "/v1/me/personality",
    {
      schema: {
        body: object(
          {
            answers: {
              type: "array",
              minItems: 20,
              maxItems: 30,
              items: object({
                questionId: str(10),
                choice: enumString(["A", "B"]),
              }),
            },
            visible: { type: "boolean" },
          },
          ["answers"]
        ),
      },
    },
    async (req) => {
      const body = req.body as {
        answers: Array<{ questionId: string; choice: "A" | "B" }>;
        visible?: boolean;
      };
      const answerMap = new Map(
        body.answers.map((a) => [a.questionId, a.choice])
      );
      if (answerMap.size !== MBTI_QUESTIONS.length) {
        fail(
          400,
          "VALIDATION_ERROR",
          `Cần trả lời đủ ${MBTI_QUESTIONS.length} câu hỏi trắc nghiệm`
        );
      }
      const counts = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
      for (const q of MBTI_QUESTIONS) {
        const choice = answerMap.get(q.id);
        if (!choice) {
          fail(400, "VALIDATION_ERROR", `Thiếu câu trả lời cho ${q.id}`);
        }
        const [first, second] = q.dimension.split("") as [
          keyof typeof counts,
          keyof typeof counts,
        ];
        if (choice === "A") counts[first]++;
        else counts[second]++;
      }
      const mbtiType =
        (counts.E >= counts.I ? "E" : "I") +
        (counts.S >= counts.N ? "S" : "N") +
        (counts.T >= counts.F ? "T" : "F") +
        (counts.J >= counts.P ? "J" : "P");
      const detail = MBTI_DETAILS[mbtiType];
      const personality = {
        type: mbtiType,
        title: detail?.title ?? mbtiType,
        summary:
          detail?.summary ?? "Phong cách giao tiếp cân bằng và linh hoạt.",
        description:
          detail?.description ??
          "Bạn có phong cách giao tiếp linh hoạt, cân bằng giữa cảm xúc và lý trí trong các mối quan hệ.",
        traits: detail?.traits ?? ["Linh hoạt", "Cân bằng"],
        version: "mbti-v2",
        visible: body.visible !== false,
        answeredAt: ctx.date(),
      };
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.update(ctx.ref("profiles", req.actor), { personality });
      });
      return { data: personality };
    }
  );

  app.patch(
    "/v1/me/personality",
    {
      schema: {
        body: object({ visible: { type: "boolean" } }),
      },
    },
    async (req) => {
      const { visible } = req.body as { visible: boolean };
      const updated = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const ref = ctx.ref("profiles", req.actor);
        const p = (await tx.get(ref)).data();
        if (!p?.personality) {
          return fail(404, "NOT_FOUND", "Bạn chưa làm trắc nghiệm tính cách");
        }
        const next = { ...p.personality, visible };
        tx.update(ref, { personality: next });
        return next;
      });
      return { data: updated };
    }
  );

  app.delete("/v1/me/personality", async (req) => {
    await ctx.db.runTransaction(async (tx) => {
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      tx.update(ctx.ref("profiles", req.actor), { personality: null });
    });
    return { data: { deleted: true } };
  });

  // F15: Music Taste (S28-S29)
  app.get("/v1/me/music", async (req) => {
    const p = (await ctx.ref("profiles", req.actor).get()).data();
    const hasSpotifyCreds =
      !!process.env.SPOTIFY_CLIENT_ID?.trim() &&
      !!process.env.SPOTIFY_CLIENT_SECRET?.trim();
    return {
      data: {
        music: p?.music ?? null,
        oauthProviders: {
          spotify: hasSpotifyCreds
            ? {
                mode: "real" as const,
                reason: "Đã cấu hình Spotify API để tìm kiếm nghệ sĩ.",
              }
            : ctx.config.demoMode
            ? {
                mode: "demo" as const,
                reason:
                  "Chế độ emulator/demo: hỗ trợ tìm & nhập danh sách nghệ sĩ Spotify mẫu.",
              }
            : {
                mode: "unavailable" as const,
                reason:
                  "Chưa cấu hình Spotify Client ID/Secret; hỗ trợ nhập gu nhạc thủ công.",
              },
          appleMusic: {
            mode: "unavailable" as const,
            reason: "Apple MusicKit yêu cầu developer token riêng.",
          },
          itunes: {
            mode: "real" as const,
            reason: "Tìm kiếm bài hát và nghệ sĩ miễn phí qua iTunes Search API.",
          },
        },
      },
    };
  });

  app.get("/v1/music/itunes/search", async (req) => {
    const q = String(((req.query ?? {}) as Record<string, unknown>).q ?? "").trim();
    if (!q) {
      fail(400, "VALIDATION_ERROR", "Cần nhập từ khóa tìm bài hát hoặc nghệ sĩ");
    }
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=10&country=VN`;
    let upstream: Response;
    try {
      upstream = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
      fail(502, "PROVIDER_ERROR", "Không kết nối được iTunes Search API");
    }
    if (!upstream!.ok) {
      fail(502, "PROVIDER_ERROR", "Lỗi tìm kiếm nhạc từ iTunes Search API");
    }
    const payload = (await upstream!.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        primaryGenreName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
      }>;
    };
    const items = (payload.results ?? [])
      .filter((r) => r.trackId && r.trackName && r.artistName)
      .map((r) => ({
        id: String(r.trackId),
        trackName: String(r.trackName),
        artistName: String(r.artistName),
        collectionName: r.collectionName ?? null,
        genre: r.primaryGenreName ?? null,
        artworkUrl: r.artworkUrl100 ?? null,
        previewUrl: r.previewUrl ?? null,
      }));
    return {
      data: {
        mode: "real" as const,
        items,
      },
    };
  });

  app.get("/v1/music/spotify/search", async (req) => {
    const q = String(((req.query ?? {}) as Record<string, unknown>).q ?? "").trim();
    if (!q) {
      fail(400, "VALIDATION_ERROR", "Cần nhập từ khóa tìm nghệ sĩ");
    }
    const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
    if (clientId && clientSecret) {
      const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        },
        body: "grant_type=client_credentials",
        signal: AbortSignal.timeout(10_000),
      });
      if (!tokenRes.ok) {
        fail(502, "PROVIDER_ERROR", "Không lấy được token từ Spotify API");
      }
      const tokenJson = (await tokenRes.json()) as { access_token: string };
      const searchRes = await fetch(
        `https://api.spotify.com/v1/search?type=artist&limit=6&q=${encodeURIComponent(q)}`,
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!searchRes.ok) {
        fail(502, "PROVIDER_ERROR", "Lỗi tìm kiếm nghệ sĩ từ Spotify API");
      }
      const searchJson = (await searchRes.json()) as {
        artists?: { items?: Array<{ id: string; name: string; genres?: string[] }> };
      };
      return {
        data: {
          mode: "real" as const,
          items: (searchJson.artists?.items ?? []).map((a) => ({
            id: a.id,
            name: a.name,
            genres: (a.genres ?? []).slice(0, 3),
          })),
        },
      };
    }

    if (!ctx.config.demoMode) {
      fail(
        503,
        "PROVIDER_UNAVAILABLE",
        "Chưa cấu hình SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET"
      );
    }

    const demoCatalog = [
      { id: "sp-son-tung", name: "Sơn Tùng M-TP", genres: ["V-Pop", "Pop"] },
      { id: "sp-den-vau", name: "Đen Vâu", genres: ["Rap Việt", "Hip-Hop"] },
      { id: "sp-vu", name: "Vũ.", genres: ["Indie Việt", "Acoustic"] },
      { id: "sp-hoang-dung", name: "Hoàng Dũng", genres: ["Ballad", "Indie Việt"] },
      { id: "sp-my-tam", name: "Mỹ Tâm", genres: ["V-Pop", "Ballad"] },
      { id: "sp-chillies", name: "Chillies", genres: ["Indie Việt", "Pop Rock"] },
      { id: "sp-taylor", name: "Taylor Swift", genres: ["Pop", "Synth-pop"] },
      { id: "sp-weeknd", name: "The Weeknd", genres: ["R&B", "Synth-pop"] },
      { id: "sp-newjeans", name: "NewJeans", genres: ["K-Pop", "R&B"] },
      { id: "sp-lana", name: "Lana Del Rey", genres: ["Alternative", "Dream Pop"] },
    ];
    const lower = q.toLowerCase();
    const matched = demoCatalog.filter(
      (item) =>
        item.name.toLowerCase().includes(lower) ||
        item.genres.some((g) => g.toLowerCase().includes(lower))
    );
    return {
      data: {
        mode: "demo" as const,
        items: matched.length ? matched : demoCatalog.slice(0, 5),
      },
    };
  });

  app.post(
    "/v1/me/music/import-spotify",
    {
      schema: {
        body: object({ consent: { type: "boolean", const: true } }),
      },
    },
    async (req) => {
      if (!ctx.config.demoMode) {
        fail(
          503,
          "PROVIDER_UNAVAILABLE",
          "Nhập nhanh từ Spotify OAuth chưa khả dụng trên cloud; hãy nhập thủ công hoặc dùng tìm kiếm khi có Spotify key."
        );
      }
      const music = {
        artists: ["Vũ.", "Hoàng Dũng", "Chillies", "The Weeknd"],
        genres: ["Indie Việt", "Acoustic", "R&B"],
        provider: "demo_spotify" as const,
        updatedAt: ctx.date(),
      };
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.update(ctx.ref("profiles", req.actor), { music });
      });
      return { data: music };
    }
  );

  app.put(
    "/v1/me/music",
    {
      schema: {
        body: object(
          {
            consent: { type: "boolean", const: true },
            artists: {
              type: "array",
              maxItems: 10,
              items: str(60),
            },
            genres: {
              type: "array",
              maxItems: 10,
              items: str(40),
            },
            provider: enumString(["manual", "demo_spotify", "itunes"]),
            tracks: {
              type: "array",
              maxItems: 5,
              items: object(
                {
                  id: str(40),
                  trackName: str(160),
                  artistName: str(120),
                  genre: str(60),
                  artworkUrl: str(400),
                  previewUrl: str(400),
                },
                ["id", "trackName", "artistName"]
              ),
            },
          },
          ["consent", "artists", "genres"]
        ),
      },
    },
    async (req) => {
      const body = req.body as {
        consent: true;
        artists: string[];
        genres: string[];
        provider?: "manual" | "demo_spotify" | "itunes";
        tracks?: Array<{
          id: string;
          trackName: string;
          artistName: string;
          genre?: string | null;
          artworkUrl?: string | null;
          previewUrl?: string | null;
        }>;
      };
      const artists = [...new Set(body.artists.map((x) => x.trim()).filter(Boolean))];
      const genres = [...new Set(body.genres.map((x) => x.trim()).filter(Boolean))];
      const tracks = (body.tracks ?? []).slice(0, 5).map((t) => ({
        id: t.id.trim(),
        trackName: t.trackName.trim(),
        artistName: t.artistName.trim(),
        ...(t.genre ? { genre: t.genre.trim() } : {}),
        ...(t.artworkUrl ? { artworkUrl: t.artworkUrl.trim() } : {}),
        ...(t.previewUrl ? { previewUrl: t.previewUrl.trim() } : {}),
      }));
      if (!artists.length && !genres.length && !tracks.length) {
        fail(400, "VALIDATION_ERROR", "Cần ít nhất 1 nghệ sĩ, bài hát hoặc thể loại nhạc");
      }
      const provider =
        body.provider === "itunes"
          ? "itunes"
          : body.provider === "demo_spotify" && ctx.config.demoMode
          ? "demo_spotify"
          : "manual";
      const music = {
        artists,
        genres,
        ...(tracks.length ? { tracks } : {}),
        provider,
        updatedAt: ctx.date(),
      };
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.update(ctx.ref("profiles", req.actor), { music });
      });
      return { data: music };
    }
  );

  app.delete("/v1/me/music", async (req) => {
    await ctx.db.runTransaction(async (tx) => {
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      tx.update(ctx.ref("profiles", req.actor), { music: null });
    });
    return { data: { deleted: true } };
  });

  // F16: Like Gate Question (S30-S31)
  app.get("/v1/me/like-gate", async (req) => {
    const p = (await ctx.ref("profiles", req.actor).get()).data();
    return {
      data: p?.likeGate
        ? {
            question: p.likeGate.question,
            answer: p.likeGate.answer,
            updatedAt: p.likeGate.updatedAt,
          }
        : null,
    };
  });

  app.put(
    "/v1/me/like-gate",
    {
      schema: {
        body: object({
          question: str(160),
          answer: str(100),
        }),
      },
    },
    async (req) => {
      const { question, answer } = req.body as {
        question: string;
        answer: string;
      };
      if (!question.trim() || !answer.trim()) {
        fail(400, "VALIDATION_ERROR", "Câu hỏi và đáp án không được trống");
      }
      const likeGate = {
        question: question.trim(),
        answer: answer.trim(),
        updatedAt: ctx.date(),
      };
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.update(ctx.ref("profiles", req.actor), { likeGate });
      });
      return { data: likeGate };
    }
  );

  app.delete("/v1/me/like-gate", async (req) => {
    await ctx.db.runTransaction(async (tx) => {
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      tx.update(ctx.ref("profiles", req.actor), { likeGate: null });
    });
    return { data: { deleted: true } };
  });

  // F17: Icebreaker Game in Chat (S32)
  app.get<{ Params: { id: string } }>(
    "/v1/matches/:id/game",
    async (req) => {
      await requireActiveFirestoreMatch(ctx, req.actor, req.params.id);
      const game = (await ctx.ref("chatGames", req.params.id).get()).data();
      return { data: game ?? null };
    }
  );

  app.post<{ Params: { id: string } }>(
    "/v1/matches/:id/game",
    {
      schema: {
        body: object(
          {
            action: enumString(["start", "answer", "skip", "end"]),
            mode: enumString(["truth", "dare"]),
            responseText: str(400),
          },
          ["action"]
        ),
      },
    },
    async (req) => {
      const body = req.body as {
        action: "start" | "answer" | "skip" | "end";
        mode?: "truth" | "dare";
        responseText?: string;
      };
      const matchId = req.params.id;
      const saved = await ctx.db.runTransaction(async (tx) => {
        const match = await requireActiveFirestoreMatch(
          ctx,
          req.actor,
          matchId,
          tx
        );
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const ref = ctx.ref("chatGames", matchId);
        const existing = (await tx.get(ref)).data();
        const otherId =
          match.memberIds.find((id: string) => id !== req.actor) ?? req.actor;
        const nowIso = ctx.date();

        if (body.action === "start") {
          const prompt = ICEBREAKER_PROMPTS[0];
          const game = {
            matchId,
            status: "active" as const,
            round: 1,
            maxRounds: ICEBREAKER_PROMPTS.length,
            turnUserId: otherId,
            mode: body.mode ?? prompt.mode,
            prompt: prompt.text,
            history: [],
            updatedAt: nowIso,
          };
          tx.set(ref, game);
          return game;
        }

        if (!existing || existing.status !== "active") {
          return fail(
            422,
            "INVALID_STATE_TRANSITION",
            "Chưa có trò chơi phá băng đang hoạt động"
          );
        }

        if (body.action === "end") {
          const ended = {
            ...existing,
            status: "ended" as const,
            updatedAt: nowIso,
          };
          tx.set(ref, ended);
          return ended;
        }

        const nextRound = existing.round + 1;
        const entry = {
          id: uid(),
          round: existing.round,
          userId: req.actor,
          action: body.action,
          prompt: existing.prompt,
          responseText:
            body.action === "answer" ? body.responseText?.trim() || "Đã trả lời" : null,
          createdAt: nowIso,
        };
        const history = [...(existing.history ?? []), entry];
        if (nextRound > ICEBREAKER_PROMPTS.length) {
          const completed = {
            ...existing,
            status: "ended" as const,
            history,
            updatedAt: nowIso,
          };
          tx.set(ref, completed);
          return completed;
        }
        const nextPrompt = ICEBREAKER_PROMPTS[nextRound - 1];
        const nextGame = {
          ...existing,
          round: nextRound,
          turnUserId: otherId,
          mode: body.mode ?? nextPrompt.mode,
          prompt: nextPrompt.text,
          history,
          updatedAt: nowIso,
        };
        tx.set(ref, nextGame);
        return nextGame;
      });
      return { data: saved };
    }
  );

  // F18: Mood Today (S33)
  app.put(
    "/v1/me/mood",
    {
      schema: {
        body: object(
          {
            code: str(40),
            label: str(80),
            expiresHours: { type: "integer", minimum: 1, maximum: 24 },
          },
          ["code", "label"]
        ),
      },
    },
    async (req) => {
      const body = req.body as {
        code: string;
        label: string;
        expiresHours?: number;
      };
      if (!body.code.trim() || !body.label.trim()) {
        fail(400, "VALIDATION_ERROR", "Nhãn tâm trạng không được trống");
      }
      const hours = body.expiresHours ?? 24;
      const nowMs = ctx.config.now();
      const mood = {
        code: body.code.trim(),
        label: body.label.trim(),
        expiresAt: new Date(nowMs + hours * 3_600_000).toISOString(),
        updatedAt: new Date(nowMs).toISOString(),
      };
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.update(ctx.ref("profiles", req.actor), { mood });
      });
      return { data: mood };
    }
  );

  app.delete("/v1/me/mood", async (req) => {
    await ctx.db.runTransaction(async (tx) => {
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      tx.update(ctx.ref("profiles", req.actor), { mood: null });
    });
    return { data: { deleted: true } };
  });
}
