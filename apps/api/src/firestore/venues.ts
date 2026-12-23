import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, uid } from "./context.js";
import { object, str } from "../schemas.js";
import {
  encodePageCursor,
  pagination,
  requireTransactionSession,
} from "./matching.js";

export const CURATED_VENUES = [
  {
    id: "venue-ca-phe-sach-q1",
    name: "Cà Phê Sách Nhã Nam",
    category: "Cà phê yên tĩnh",
    district: "Quận 1, TP.HCM",
    address: "Đường Sách Nguyễn Văn Bình, Bến Nghé, Quận 1",
    latitude: 10.7801,
    longitude: 106.6995,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Không gian mở, nhiều ánh sáng và có nhân viên thường trực.",
      "Gần khu vực trung tâm, dễ chủ động phương tiện di chuyển.",
    ],
    voucher: {
      mode: "demo" as const,
      title: "Ưu đãi mẫu: Giảm 15% đồ uống cho buổi hẹn đầu",
      code: "GAP-DEMO-15",
      notice: "Ưu đãi minh họa; chưa kết nối đối tác thanh toán thật.",
    },
  },
  {
    id: "venue-the-workshop-q1",
    name: "The Workshop Specialty Coffee",
    category: "Cà phê trò chuyện",
    district: "Quận 1, TP.HCM",
    address: "27 Ngô Đức Kế, Bến Nghé, Quận 1",
    latitude: 10.7745,
    longitude: 106.7043,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Quán rộng rãi, bàn tách biệt vừa đủ để trò chuyện thoải mái.",
      "Có bảo vệ tòa nhà và dễ gọi xe công nghệ.",
    ],
    voucher: null,
  },
  {
    id: "venue-nha-hang-pho-co",
    name: "Bistro Phố Cổ",
    category: "Nhà hàng ăn tối",
    district: "Hoàn Kiếm, Hà Nội",
    address: "18 Lý Thái Tổ, Hoàn Kiếm, Hà Nội",
    latitude: 21.0278,
    longitude: 105.8565,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Khu vực đông người qua lại, ánh sáng tốt vào buổi tối.",
      "Phù hợp buổi hẹn thứ hai hoặc ăn tối công khai.",
    ],
    voucher: {
      mode: "demo" as const,
      title: "Ưu đãi mẫu: Tặng 1 món tráng miệng khi đặt bàn trước",
      code: "GAP-DINNER-DEMO",
      notice: "Ưu đãi minh họa; cần xác nhận trực tiếp tại quán.",
    },
  },
  {
    id: "venue-cong-vien-thong-nhat",
    name: "Khu dạo bộ Công viên Thống Nhất",
    category: "Hoạt động ngoài trời",
    district: "Hai Bà Trưng, Hà Nội",
    address: "354A Lê Duẩn, Hai Bà Trưng, Hà Nội",
    latitude: 21.0168,
    longitude: 105.8442,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Nên đi vào ban ngày (07:00–17:30) khi đông người tập thể dục.",
      "Không gian thoáng, phù hợp đi dạo và uống nước.",
    ],
    voucher: null,
  },
] as const;

const VENUE_BY_ID = new Map<string, (typeof CURATED_VENUES)[number]>(
  CURATED_VENUES.map((v) => [v.id, v])
);

export const EXPLORE_TOPICS = [
  { id: "coffee", label: "Cà phê & Sách", keywords: ["cà phê", "coffee", "đọc sách", "sách"] },
  { id: "sport", label: "Thể thao & Chạy bộ", keywords: ["chạy bộ", "gym", "thể thao", "bơi", "cầu lông"] },
  { id: "music", label: "Âm nhạc & Indie", keywords: ["nhạc", "âm nhạc", "indie", "concert", "guitar"] },
  { id: "travel", label: "Du lịch & Khám phá", keywords: ["du lịch", "phượt", "cắm trại", "biển", "núi"] },
  { id: "food", label: "Ẩm thực & Nấu ăn", keywords: ["nấu ăn", "ẩm thực", "ăn uống", "bánh"] },
] as const;

export const EXPLORE_VIBES = [
  { id: "warm", label: "Ấm áp & Chân thành", datingGoals: ["relationship"] },
  { id: "playful", label: "Vui vẻ & Nhẹ nhàng", datingGoals: ["casual", "friendship"] },
  { id: "deep", label: "Sâu sắc & Lâu dài", datingGoals: ["relationship"] },
  { id: "open", label: "Cởi mở & Kết bạn", datingGoals: ["friendship", "unsure"] },
] as const;

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const x =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) *
      Math.cos(lat2 * r) *
      Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(x)));
}

export function registerFirestoreVenues(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/venues", async (req) => {
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const q = typeof queryObj.q === "string" ? queryObj.q.trim().toLowerCase() : "";
    const matchId =
      typeof queryObj.matchId === "string" ? queryObj.matchId.trim() : "";

    // Compute approximate anchor point (own consented GPS, or midpoint with active match partner without revealing coordinates).
    let anchor: { latitude: number; longitude: number; midpointUsed: boolean } | null = null;
    const ownLoc = (await ctx.ref("locations", req.actor).get()).data();
    if (ownLoc?.consent === true) {
      anchor = {
        latitude: ownLoc.latitude,
        longitude: ownLoc.longitude,
        midpointUsed: false,
      };
      if (matchId) {
        const match = (await ctx.ref("matches", matchId).get()).data();
        if (match?.status === "active" && match.memberIds?.includes(req.actor)) {
          const otherId = match.memberIds.find((id: string) => id !== req.actor);
          const otherLoc = otherId
            ? (await ctx.ref("locations", otherId).get()).data()
            : undefined;
          if (otherLoc?.consent === true) {
            anchor = {
              latitude: (ownLoc.latitude + otherLoc.latitude) / 2,
              longitude: (ownLoc.longitude + otherLoc.longitude) / 2,
              midpointUsed: true,
            };
          }
        }
      }
    }

    const filtered = CURATED_VENUES.filter(
      (v) =>
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.district.toLowerCase().includes(q)
    );
    const results = await Promise.all(
      filtered.map(async (venue) => {
        const snap = await ctx
          .collection("venueReviews")
          .where("venueId", "==", venue.id)
          .get();
        const reviews = snap.docs.map((d) => d.data());
        const avgRating = reviews.length
          ? Number(
              (
                reviews.reduce((sum, r) => sum + Number(r.rating ?? 0), 0) /
                reviews.length
              ).toFixed(1)
            )
          : null;
        const distanceKm = anchor
          ? Number(
              haversineKm(
                anchor.latitude,
                anchor.longitude,
                venue.latitude,
                venue.longitude
              ).toFixed(1)
            )
          : null;
        return {
          ...venue,
          reviewCount: reviews.length,
          avgRating,
          distanceKm,
        };
      })
    );
    if (anchor) {
      results.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }
    return {
      data: results,
      meta: {
        midpointUsed: anchor?.midpointUsed ?? false,
        disclaimer:
          "Địa điểm và đánh giá chỉ mang tính tham khảo; luôn ưu tiên không gian công cộng và tự chủ di chuyển.",
      },
    };
  });

  app.get<{ Params: { id: string } }>("/v1/venues/:id", async (req) => {
    const venue = VENUE_BY_ID.get(req.params.id);
    if (!venue) {
      fail(404, "NOT_FOUND", "Không tìm thấy địa điểm");
    }
    const snap = await ctx
      .collection("venueReviews")
      .where("venueId", "==", venue!.id)
      .get();
    const reviews = snap.docs.map((d) => d.data());
    const avgRating = reviews.length
      ? Number(
          (
            reviews.reduce((sum, r) => sum + Number(r.rating ?? 0), 0) /
            reviews.length
          ).toFixed(1)
        )
      : null;
    return {
      data: {
        ...venue,
        reviewCount: reviews.length,
        avgRating,
      },
    };
  });

  app.get<{ Params: { id: string } }>(
    "/v1/venues/:id/reviews",
    async (req) => {
      if (!VENUE_BY_ID.has(req.params.id)) {
        fail(404, "NOT_FOUND", "Không tìm thấy địa điểm");
      }
      const { limit, cursor } = pagination(req.query);
      let query = ctx
        .collection("venueReviews")
        .where("venueId", "==", req.params.id)
        .orderBy("createdAt")
        .orderBy("id")
        .limit(limit + 1);
      if (cursor) query = query.startAfter(...cursor);
      const rows = (await query.get()).docs.map((d) => d.data());
      const page = rows.slice(0, limit);
      return {
        data: page.map((r) => ({
          id: r.id,
          venueId: r.venueId,
          rating: r.rating,
          wellLit: r.wellLit,
          crowdedEnough: r.crowdedEnough,
          comment: r.comment ?? null,
          createdAt: r.createdAt,
        })),
        meta: {
          nextCursor:
            rows.length > limit && page.length
              ? encodePageCursor(page.at(-1)!)
              : null,
        },
      };
    }
  );

  app.post<{ Params: { id: string } }>(
    "/v1/venues/:id/reviews",
    {
      schema: {
        body: object(
          {
            rating: { type: "integer", minimum: 1, maximum: 5 },
            wellLit: { type: "boolean" },
            crowdedEnough: { type: "boolean" },
            comment: str(400),
          },
          ["rating", "wellLit", "crowdedEnough"]
        ),
      },
    },
    async (req) => {
      if (!VENUE_BY_ID.has(req.params.id)) {
        fail(404, "NOT_FOUND", "Không tìm thấy địa điểm");
      }
      const body = req.body as {
        rating: number;
        wellLit: boolean;
        crowdedEnough: boolean;
        comment?: string;
      };
      const docId = `${req.params.id}_${req.actor}`;
      const saved = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const ref = ctx.ref("venueReviews", docId);
        const existing = (await tx.get(ref)).data();
        const record = {
          id: existing?.id ?? uid(),
          venueId: req.params.id,
          userId: req.actor,
          rating: body.rating,
          wellLit: body.wellLit,
          crowdedEnough: body.crowdedEnough,
          comment: body.comment?.trim() || null,
          createdAt: existing?.createdAt ?? ctx.date(),
          updatedAt: ctx.date(),
        };
        tx.set(ref, record);
        return record;
      });
      return {
        data: {
          id: saved.id,
          venueId: saved.venueId,
          rating: saved.rating,
          wellLit: saved.wellLit,
          crowdedEnough: saved.crowdedEnough,
          comment: saved.comment,
          createdAt: saved.createdAt,
        },
      };
    }
  );

  app.get("/v1/explore/topics", async () => ({
    data: {
      topics: EXPLORE_TOPICS,
      vibes: EXPLORE_VIBES,
      notice:
        "Lọc theo chủ đề và phong cách dựa trên sở thích, mục đích hẹn hò tự khai; vẫn giữ nguyên bộ lọc an toàn và chặn.",
    },
  }));
}
