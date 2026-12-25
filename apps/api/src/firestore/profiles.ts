import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail } from "./context.js";
import { object, profilePatch, preferencesPatch, coords } from "../schemas.js";
import { defaultPreferences } from "./auth.js";
import { getEffectiveEntitlement } from "./entitlements.js";
import {
  pairDocumentId,
  requireTransactionSession,
} from "./matching.js";

export async function firestoreProfile(
  ctx: FirestoreContext,
  id: string,
  own = false,
  preloadedProfile?: Record<string, any>
) {
  const p = preloadedProfile ?? (await ctx.ref("profiles", id).get()).data();
  if (!p) return fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
  const ids = (p.mediaIds as string[]) ?? [];
  const media = ids.length
    ? (await ctx.db.getAll(...ids.map((x) => ctx.ref("media", x))))
        .filter(
          (x) =>
            x.exists && x.data()!.userId === id && x.data()!.scope === "profile"
        )
        .map((x) => {
          const updatedAt = x.data()!.updatedAt;
          const v =
            typeof updatedAt === "string" && updatedAt
              ? `?v=${encodeURIComponent(updatedAt)}`
              : "";
          return {
            id: x.id,
            kind: x.data()!.kind,
            url: `/v1/media/${x.id}/content${v}`,
            position: x.data()!.position,
            caption:
              typeof x.data()!.caption === "string" && x.data()!.caption.trim()
                ? x.data()!.caption.trim()
                : null,
          };
        })
        .sort((a, b) => a.position - b.position)
    : [];
  const reviewSnap = await ctx
    .collection("dateReviews")
    .where("targetUserId", "==", id)
    .get()
    .catch(() => null);
  const reviews = reviewSnap ? reviewSnap.docs.map((d) => d.data()) : [];
  const reputationBadges: string[] = [];
  if (reviews.length >= 3) {
    const punctualRate =
      reviews.filter((r) => r.punctual === true).length / reviews.length;
    const accurateRate =
      reviews.filter((r) => r.accuratePhotos === true).length / reviews.length;
    const respectfulRate =
      reviews.filter((r) => r.respectful === true).length / reviews.length;
    if (punctualRate >= 0.7) reputationBadges.push("Đúng giờ");
    if (accurateRate >= 0.7) reputationBadges.push("Giống ảnh");
    if (respectfulRate >= 0.7) reputationBadges.push("Lịch sự");
  }
  return {
    userId: id,
    displayName: p.displayName,
    ...(own && p.dateOfBirth ? { dateOfBirth: p.dateOfBirth } : {}),
    ...(own
      ? {
          visibility: p.visibility === "hidden" ? "hidden" : "public",
          incognito: p.incognito === true,
        }
      : {}),
    age: p.dateOfBirth ? ctx.age(p.dateOfBirth) : 0,
    gender: p.gender,
    bio: p.bio,
    datingGoal: p.datingGoal,
    interests: p.interests ?? [],
    lifestyle: p.lifestyle ?? {},
    advanced: {
      children: null,
      heightCm: null,
      education: null,
      religion: null,
      hometown: null,
      ...p.advanced,
    },
    personality:
      p.personality && (own || p.personality.visible !== false)
        ? {
            type: p.personality.type,
            title: p.personality.title,
            summary: p.personality.summary,
            description: p.personality.description,
            traits: p.personality.traits,
            version: p.personality.version,
            visible: p.personality.visible !== false,
            answeredAt: p.personality.answeredAt,
          }
        : null,
    mood:
      p.mood &&
      typeof p.mood.expiresAt === "string" &&
      Date.parse(p.mood.expiresAt) > ctx.config.now()
        ? p.mood
        : null,
    music: p.music ?? null,
    likeGate: p.likeGate
      ? {
          question: p.likeGate.question,
          updatedAt: p.likeGate.updatedAt,
        }
      : null,
    media,
    reputationBadges,
    verification: p.verification
      ? { status: p.verification.status, mode: p.verification.mode }
      : { status: "not_submitted", mode: "demo" },
  };
}
export async function prefs(ctx: FirestoreContext, id: string) {
  return (
    (await ctx.ref("preferences", id).get()).data() ?? defaultPreferences()
  );
}
export function registerFirestoreProfiles(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/me/profile", async (req) => ({
    data: await firestoreProfile(ctx, req.actor, true),
  }));
  app.patch(
    "/v1/me/profile",
    { schema: { body: profilePatch } },
    async (req) => {
      const body = req.body as any;
      if (body.dateOfBirth) {
        const date = new Date(body.dateOfBirth + "T00:00:00Z");
        if (
          Number.isNaN(date.getTime()) ||
          date.toISOString().slice(0, 10) !== body.dateOfBirth ||
          ctx.age(body.dateOfBirth) < 18 ||
          ctx.age(body.dateOfBirth) > 120
        )
          fail(
            422,
            "AGE_INVALID",
            "Ngày sinh hợp lệ và đủ 18 tuổi là bắt buộc"
          );
      }
      if (body.displayName !== undefined && !body.displayName.trim())
        fail(400, "VALIDATION_ERROR", "Tên không được trống");
      if (body.advanced)
        for (const v of Object.values(body.advanced))
          if (typeof v === "string" && !v.trim())
            fail(400, "VALIDATION_ERROR", "Trường mở rộng không được trống");
      await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("profiles", req.actor),
          p = (await tx.get(ref)).data();
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (!p) return fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        if (body.incognito === true) {
          const entitlement = await getEffectiveEntitlement(ctx, req.actor, tx);
          if (entitlement.plan === "free") {
            fail(
              403,
              "ENTITLEMENT_REQUIRED",
              "Chế độ ẩn danh yêu cầu gói Gặp Plus hoặc Gold"
            );
          }
        }
        const changes = {
          ...body,
          ...(body.lifestyle
            ? {
                lifestyle: Object.fromEntries(
                  Object.entries({ ...p.lifestyle, ...body.lifestyle }).filter(
                    ([, value]) => value !== null
                  )
                ),
              }
            : {}),
          ...(body.advanced
            ? { advanced: { ...p.advanced, ...body.advanced } }
            : {}),
        };
        if (Object.keys(changes).length) tx.update(ref, changes);
      });
      ctx.cache.invalidatePrefix("discovery:");
      return { data: await firestoreProfile(ctx, req.actor, true) };
    }
  );
  app.get<{ Params: { id: string } }>("/v1/profiles/:id", async (req) => {
    await ctx.target(req.actor, req.params.id);
    const [rawDoc, matchDoc] = await ctx.db.getAll(
      ctx.ref("profiles", req.params.id),
      ctx.ref("matches", pairDocumentId(req.actor, req.params.id))
    );
    const raw = rawDoc.data();
    const isActiveMatch = matchDoc.data()?.status === "active";
    if (
      (!isActiveMatch && raw?.visibility !== "public") ||
      (await ctx.blocked(req.actor, req.params.id)) ||
      !(await ctx.complete(req.params.id))
    )
      fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
    return { data: await firestoreProfile(ctx, req.params.id) };
  });
  app.get("/v1/me/preferences", async (req) => ({
    data: await prefs(ctx, req.actor),
  }));
  app.patch(
    "/v1/me/preferences",
    { schema: { body: preferencesPatch } },
    async (req) => {
      const data = await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("preferences", req.actor),
          old = (await tx.get(ref)).data() ?? defaultPreferences(),
          body = req.body as any;
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const hasNonNullAdvanced =
          body.advancedFilters &&
          Object.values(body.advancedFilters).some(
            (value) => value !== null && value !== undefined
          );
        if (hasNonNullAdvanced) {
          const entitlement = await getEffectiveEntitlement(ctx, req.actor, tx);
          if (!entitlement.features.advancedFilters) {
            fail(
              403,
              "ENTITLEMENT_REQUIRED",
              "Bộ lọc nâng cao yêu cầu gói Gặp Plus hoặc Gold"
            );
          }
        }
        const p = {
          ...old,
          ...body,
          advancedFilters: { ...old.advancedFilters, ...body.advancedFilters },
        };
        if (p.minAge > p.maxAge)
          fail(422, "AGE_RANGE_INVALID", "minAge không được lớn hơn maxAge");
        const f = p.advancedFilters;
        if (
          f.minHeightCm != null &&
          f.maxHeightCm != null &&
          f.minHeightCm > f.maxHeightCm
        )
          fail(422, "HEIGHT_RANGE_INVALID", "Khoảng chiều cao không hợp lệ");
        for (const v of Object.values(f))
          if (typeof v === "string" && !v.trim())
            fail(400, "VALIDATION_ERROR", "Bộ lọc không được trống");
        tx.set(ref, p);
        return p;
      });
      ctx.cache.invalidatePrefix(`discovery:${req.actor}:`);
      return { data };
    }
  );
  app.get(
    "/v1/me/location",
    { schema: { querystring: object({}) } },
    async (req) => {
      const location = (await ctx.ref("locations", req.actor).get()).data();
      const hasLocation = location?.consent === true;
      // PUT stores ctx.date().toISOString(); malformed legacy values stay unknown.
      const updatedAt =
        hasLocation &&
        typeof location.updatedAt === "string" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(location.updatedAt) &&
        Number.isFinite(Date.parse(location.updatedAt)) &&
        new Date(location.updatedAt).toISOString() === location.updatedAt
          ? location.updatedAt
          : null;
      return { data: { hasLocation, updatedAt } };
    }
  );
  app.put(
    "/v1/me/location",
    {
      schema: {
        body: object({
          ...coords.properties,
          consent: { type: "boolean", const: true },
        }),
      },
    },
    async (req) => {
      const updatedAt = ctx.date();
      await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.set(ctx.ref("locations", req.actor), {
          ...(req.body as object),
          updatedAt,
        });
      });
      ctx.cache.invalidatePrefix("discovery:");
      return { data: { consent: true, updatedAt } };
    }
  );
  app.delete("/v1/me/location", async (req) => {
    await ctx.db.runTransaction(async (tx) => {
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      tx.delete(ctx.ref("locations", req.actor));
    });
    ctx.cache.invalidatePrefix("discovery:");
    return { data: { consent: false } };
  });
}
