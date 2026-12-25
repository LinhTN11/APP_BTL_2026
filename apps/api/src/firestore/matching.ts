import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { DocumentData, Transaction } from "firebase-admin/firestore";
import { FirestoreContext, fail, uid } from "./context.js";
import { getEffectiveEntitlement } from "./entitlements.js";
import { tryContactBlockHash } from "./safety.js";
import { EXPLORE_TOPICS, EXPLORE_VIBES } from "./venues.js";
import { isUserOnline } from "./chat.js";
import { object, uuid, enumString, str } from "../schemas.js";

// Both instances address exactly the same document, including before a match exists.
export function pairDocumentId(a: string, b: string) {
  const hex = createHash("sha256")
    .update([a, b].sort().join(":"))
    .digest("hex")
    .slice(0, 32)
    .split("");
  hex[12] = "5";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(
    12,
    16
  )}-${value.slice(16, 20)}-${value.slice(20)}`;
}
export function pagination(query: any) {
  const limit = query?.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50)
    fail(400, "VALIDATION_ERROR", "limit phải từ 1 đến 50");
  let cursor: [string, string] | null = null;
  if (query?.cursor) {
    try {
      const parsed = JSON.parse(
        Buffer.from(query.cursor, "base64url").toString()
      );
      if (
        !Array.isArray(parsed) ||
        parsed.length !== 2 ||
        parsed.some((x) => typeof x !== "string") ||
        !Number.isFinite(Date.parse(parsed[0])) ||
        !/^[\da-f-]{36}$/i.test(parsed[1])
      )
        throw Error();
      cursor = parsed as [string, string];
    } catch {
      fail(400, "INVALID_CURSOR", "Cursor không hợp lệ");
    }
  }
  return { limit, cursor };
}
export const encodePageCursor = (row: DocumentData) =>
  Buffer.from(JSON.stringify([row.createdAt, row.id])).toString("base64url");
export async function requireTransactionSession(
  ctx: FirestoreContext,
  tx: Transaction,
  actor: string,
  sessionKey: string
) {
  const [sessionDoc, userDoc] = await tx.getAll(
      ctx.ref("sessions", sessionKey),
      ctx.ref("users", actor)
    ),
    session = sessionDoc.data();
  if (
    !session ||
    session.userId !== actor ||
    session.revokedAt !== null ||
    session.expiresAt <= ctx.config.now() ||
    !ctx.availableUser(userDoc.data()) ||
    (!ctx.config.demoMode && session.mode === "demo")
  )
    fail(401, "SESSION_EXPIRED", "Phiên đăng nhập không còn hiệu lực");
}
export function assertMatchMember(
  match: DocumentData | undefined,
  actor: string
): asserts match is DocumentData {
  if (!match || !match.memberIds.includes(actor))
    fail(404, "NOT_FOUND", "Không tìm thấy kết nối");
}
export async function requireActiveFirestoreMatch(
  ctx: FirestoreContext,
  actor: string,
  id: string,
  transaction?: Transaction
) {
  const read = async (collection: string, key: string) =>
    (transaction
      ? await transaction.get(ctx.ref(collection, key))
      : await ctx.ref(collection, key).get()
    ).data();
  const match = await read("matches", id);
  assertMatchMember(match, actor);
  const [a, b] = match.memberIds as string[];
  const refs = [
    ctx.ref("blocks", `${a}_${b}`),
    ctx.ref("blocks", `${b}_${a}`),
    ctx.ref("users", a),
    ctx.ref("users", b),
  ];
  const docs = transaction
    ? await transaction.getAll(...refs)
    : await ctx.db.getAll(...refs);
  if (
    match.status !== "active" ||
    docs[0].exists ||
    docs[1].exists ||
    docs.slice(2).some((x) => !ctx.availableUser(x.data()))
  )
    fail(403, "MATCH_INACTIVE", "Kết nối đã kết thúc");
  return match;
}
export async function firestoreMatchDto(
  ctx: FirestoreContext,
  match: DocumentData,
  actor: string
) {
  const otherId = match.memberIds.find((id: string) => id !== actor);
  const [[otherUserDoc, otherProfileDoc, readCursorDoc], legacyLatestSnap] =
    await Promise.all([
      ctx.db.getAll(
        ctx.ref("users", otherId),
        ctx.ref("profiles", otherId),
        ctx.ref("readCursors", `${actor}_${match.id}`)
      ),
      !match.lastMessage && typeof match.lastMessageAt === "string"
        ? ctx
            .collection("messages")
            .where("matchId", "==", match.id)
            .orderBy("createdAt")
            .orderBy("id")
            .startAt(match.lastMessageAt)
            .limit(5)
            .get()
            .catch(() => null)
        : Promise.resolve(null),
    ]);
  const otherUserData = otherUserDoc.data();
  const otherProfileData = otherProfileDoc.data();
  if (!ctx.availableUser(otherUserData) || !otherProfileData)
    return fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
  const otherUser = {
    id: otherId,
    displayName: otherProfileData.displayName,
    online: isUserOnline(otherId),
    lastSeenAt:
      typeof otherUserData?.lastSeenAt === "string"
        ? otherUserData.lastSeenAt
        : null,
    verified:
      otherProfileData?.verification?.mode === "real" &&
      otherProfileData?.verification?.status === "verified",
  };
  const mediaIds = (otherProfileData.mediaIds as string[] | undefined) ?? [];
  const firstMediaId = mediaIds[0] ?? null;
  const avatarUrl = firstMediaId ? `/v1/media/${firstMediaId}/content` : null;
  const latest =
    match.lastMessage ?? legacyLatestSnap?.docs.at(-1)?.data() ?? null;
  const readCursor = readCursorDoc.data();
  const lastMessage = latest
    ? {
        id: String(latest.id),
        kind: latest.kind as "text" | "gif" | "sticker" | "location" | "image",
        ...(typeof latest.text === "string" ? { text: latest.text } : {}),
        senderId: String(latest.senderId),
        createdAt: String(latest.createdAt),
      }
    : null;
  const hasUnread =
    !!latest &&
    latest.senderId !== actor &&
    readCursor?.messageId !== latest.id &&
    (!readCursor?.readAt ||
      Date.parse(String(latest.createdAt)) >
        Date.parse(String(readCursor.readAt)));
  return {
    id: match.id,
    otherUser: { ...otherUser, avatarUrl },
    status: match.status,
    createdAt: match.createdAt,
    lastMessage,
    hasUnread,
  };
}
export function endFirestoreMatchRooms(
  ctx: FirestoreContext,
  matchId: string,
  reason: "blocked" | "unmatched"
) {
  ctx.io.to(`match:${matchId}`).emit("match:ended", { matchId, reason });
  ctx.io.in(`match:${matchId}`).socketsLeave(`match:${matchId}`);
}
export type ProfileRequirement = "displayName" | "dateOfBirth" | "bio" | "media";
export function missingProfileRequirements(
  ctx: FirestoreContext,
  profile: DocumentData | undefined,
  hasValidMedia: boolean = (profile?.mediaIds?.length ?? 0) > 0
): ProfileRequirement[] {
  const missing: ProfileRequirement[] = [];
  if (!profile?.displayName?.trim()) missing.push("displayName");
  if (ctx.age(profile?.dateOfBirth) < 18) missing.push("dateOfBirth");
  if (!profile?.bio?.trim()) missing.push("bio");
  if (!hasValidMedia) missing.push("media");
  return missing;
}
export async function hasValidProfileMedia(
  ctx: FirestoreContext,
  userId: string,
  profile: DocumentData | undefined,
  tx?: Transaction
): Promise<boolean> {
  const mediaIds = (profile?.mediaIds as string[] | undefined) ?? [];
  if (!(mediaIds.length > 0)) return false;
  const refs = mediaIds.map((id) => ctx.ref("media", id));
  const docs = tx ? await tx.getAll(...refs) : await ctx.db.getAll(...refs);
  return docs.some(
    (d) =>
      d.exists &&
      d.data()?.userId === userId &&
      d.data()?.scope === "profile"
  );
}
export const complete = (
  ctx: FirestoreContext,
  profile: DocumentData | undefined,
  hasValidMedia?: boolean
) =>
  !!profile &&
  missingProfileRequirements(ctx, profile, hasValidMedia).length === 0;
const kilometres = (a: DocumentData, b: DocumentData) => {
  const r = Math.PI / 180,
    x =
      Math.sin(((b.latitude - a.latitude) * r) / 2) ** 2 +
      Math.cos(a.latitude * r) *
        Math.cos(b.latitude * r) *
        Math.sin(((b.longitude - a.longitude) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(x)));
};

export function registerFirestoreMatching(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/discovery", async (req) => {
    const queryCacheKey = `discovery:${req.actor}:${req.url}`;
    const ttlMs = ctx.database.mode === "emulator" ? 0 : 15_000;
    return ctx.cache.getOrLoad(queryCacheKey, ttlMs, async () => {
    const { limit, cursor } = pagination(req.query);
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const topicId =
      typeof queryObj.topic === "string" ? queryObj.topic.trim() : "";
    const vibeId =
      typeof queryObj.vibe === "string" ? queryObj.vibe.trim() : "";
    const mbtiFilter =
      typeof queryObj.mbti === "string"
        ? queryObj.mbti.trim().toUpperCase()
        : "";
    const musicFilter =
      typeof queryObj.music === "string"
        ? queryObj.music.trim().toLowerCase()
        : "";
    const activeTopic = topicId
      ? EXPLORE_TOPICS.find((t) => t.id === topicId)
      : undefined;
    const activeVibe = vibeId
      ? EXPLORE_VIBES.find((v) => v.id === vibeId)
      : undefined;
    const entitlement = await getEffectiveEntitlement(ctx, req.actor);
    const [preferenceDoc, locationDoc, ownProfileDoc, ownUserDoc] =
      await ctx.db.getAll(
        ctx.ref("preferences", req.actor),
        ctx.ref("locations", req.actor),
        ctx.ref("profiles", req.actor),
        ctx.ref("users", req.actor)
      );
    const ownContactBlockSnap = await ctx
      .collection("contactBlocks")
      .where("actorId", "==", req.actor)
      .get()
      .catch(() => null);
    const ownBlockedPhoneHashes = new Set<string>(
      (ownContactBlockSnap?.docs ?? [])
        .map((d) => d.data()?.phoneHash)
        .filter((h): h is string => typeof h === "string" && h.length > 0)
    );
    const ownPhoneHash = tryContactBlockHash(ownUserDoc.data()?.phone);
    const ownProfile = ownProfileDoc.data();
    const ownHasMedia = await hasValidProfileMedia(ctx, req.actor, ownProfile);
    const ownMissing = missingProfileRequirements(ctx, ownProfile, ownHasMedia);
    const preferences = preferenceDoc.data() ?? {
      genders: ["male", "female", "other"],
      minAge: 18,
      maxAge: 100,
      radiusKm: 100,
      advancedFilters: {},
    };
    const ownLocation = locationDoc.data(),
      candidates: Array<{ dto: any; boosted: boolean }> = [];
    const nowMs = ctx.config.now();
    let after = cursor,
      scanned = 0,
      exhausted = false;
    let excludedByInteraction = 0;
    let excludedByIncomplete = 0;
    let excludedByFilter = 0;
    let excludedByRadius = 0;
    // Bounded scan windows avoid loading an entire cloud collection when filters exclude most candidates.
    while (candidates.length < limit && scanned < 200 && !exhausted) {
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
      let consumed = 0;
      for (const userDoc of snapshot.docs) {
        const user = userDoc.data(),
          target = userDoc.id;
        consumed++;
        scanned++;
        after = [user.createdAt, user.id];
        if (target === req.actor || !ctx.availableUser(user)) continue;
        const targetPhoneHash = tryContactBlockHash(user.phone);
        if (targetPhoneHash && ownBlockedPhoneHashes.has(targetPhoneHash)) {
          excludedByInteraction++;
          continue;
        }
        const docs = await ctx.db.getAll(
          ctx.ref("profiles", target),
          ctx.ref("blocks", `${req.actor}_${target}`),
          ctx.ref("blocks", `${target}_${req.actor}`),
          ctx.ref("swipes", `${req.actor}_${target}`),
          ctx.ref("matches", pairDocumentId(req.actor, target))
        );
        if (docs.slice(1, 5).some((document) => document.exists)) {
          excludedByInteraction++;
          continue;
        }
        const profile = docs[0].data();
        if (!complete(ctx, profile) || profile!.visibility !== "public") {
          excludedByIncomplete++;
          continue;
        }
        // F35 Incognito: only visible to people the incognito user already liked.
        if (profile!.incognito === true) {
          const reverseSwipe = (
            await ctx.ref("swipes", `${target}_${req.actor}`).get()
          ).data();
          const reverseAction = reverseSwipe?.action;
          if (reverseAction !== "like" && reverseAction !== "super_like") {
            excludedByFilter++;
            continue;
          }
        }
        const age = ctx.age(profile!.dateOfBirth);
        if (
          !preferences.genders.includes(profile!.gender) ||
          age < preferences.minAge ||
          age > preferences.maxAge
        ) {
          excludedByFilter++;
          continue;
        }
        const filters = entitlement.features.advancedFilters ? (preferences.advancedFilters ?? {}) : {},
          advanced = profile!.advanced ?? {};
        if (
          filters.datingGoal != null &&
          profile!.datingGoal !== filters.datingGoal
        ) {
          excludedByFilter++;
          continue;
        }
        if (
          ["children", "education", "religion", "hometown"].some(
            (key) =>
              filters[key] != null &&
              String(advanced[key] ?? "")
                .normalize("NFKC")
                .trim()
                .toLowerCase() !==
                String(filters[key]).normalize("NFKC").trim().toLowerCase()
          )
        ) {
          excludedByFilter++;
          continue;
        }
        if (
          filters.minHeightCm != null &&
          (advanced.heightCm == null || advanced.heightCm < filters.minHeightCm)
        ) {
          excludedByFilter++;
          continue;
        }
        if (
          filters.maxHeightCm != null &&
          (advanced.heightCm == null || advanced.heightCm > filters.maxHeightCm)
        ) {
          excludedByFilter++;
          continue;
        }
        if (activeTopic) {
          const interestsLower = ((profile!.interests as string[]) ?? []).map(
            (x) => x.toLowerCase()
          );
          const bioLower = String(profile!.bio ?? "").toLowerCase();
          const matchesTopic = activeTopic.keywords.some(
            (kw) =>
              interestsLower.some((i) => i.includes(kw)) ||
              bioLower.includes(kw)
          );
          if (!matchesTopic) {
            excludedByFilter++;
            continue;
          }
        }
        if (activeVibe) {
          const goals: readonly string[] = activeVibe.datingGoals;
          if (!goals.includes(String(profile!.datingGoal ?? ""))) {
            excludedByFilter++;
            continue;
          }
        }
        if (mbtiFilter) {
          const visibleMbti =
            profile!.personality &&
            profile!.personality.visible !== false &&
            typeof profile!.personality.type === "string"
              ? profile!.personality.type.toUpperCase()
              : "";
          if (visibleMbti !== mbtiFilter) {
            excludedByFilter++;
            continue;
          }
        }
        if (musicFilter) {
          const artists: string[] = Array.isArray(profile!.music?.artists)
            ? profile!.music.artists
            : [];
          const genres: string[] = Array.isArray(profile!.music?.genres)
            ? profile!.music.genres
            : [];
          const matchedMusic = [...artists, ...genres].some((item) =>
            String(item).toLowerCase().includes(musicFilter)
          );
          if (!matchedMusic) {
            excludedByFilter++;
            continue;
          }
        }
        const stage2 = await ctx.db.getAll(
          ctx.ref("locations", target),
          ctx.ref("boosts", target),
          ...(ownPhoneHash
            ? [ctx.ref("contactBlocks", `${target}_${ownPhoneHash}`)]
            : [])
        );
        if (ownPhoneHash && stage2[2]?.exists) {
          excludedByInteraction++;
          continue;
        }
        const location = stage2[0].data();
        let distanceKm: number | null = null;
        if (ownLocation?.consent && location?.consent) {
          const dist = kilometres(ownLocation, location);
          if (dist > preferences.radiusKm) {
            excludedByRadius++;
            continue;
          }
          distanceKm = Math.max(1, Math.round(dist));
        }
        const dto = await ctx.profile(target, false, profile);
        if (!(dto.media?.length > 0)) {
          excludedByIncomplete++;
          continue;
        }
        const boostDoc = stage2[1].data();
        const boosted =
          !!boostDoc &&
          typeof boostDoc.expiresAt === "string" &&
          Date.parse(boostDoc.expiresAt) > nowMs;
        candidates.push({
          dto: { ...dto, ...(distanceKm !== null ? { distanceKm } : {}) },
          boosted,
        });
        if (candidates.length === limit) break;
      }
      exhausted =
        consumed === snapshot.size &&
        snapshot.size < Math.min(50, 200 - scanned + consumed);
    }
    const data = candidates
      .sort((a, b) => Number(b.boosted) - Number(a.boosted))
      .map((item) => item.dto);
    let emptyReason: string | undefined;
    if (data.length === 0 && exhausted) {
      if (excludedByFilter > 0 || excludedByRadius > 0) {
        emptyReason =
          "Không có hồ sơ khớp với bộ lọc hoặc bán kính hiện tại. Bạn có thể mở Bộ lọc cơ bản hoặc cập nhật vị trí GPS rồi thử lại.";
      } else if (excludedByInteraction > 0 && excludedByIncomplete > 0) {
        emptyReason =
          "Bạn đã xem hoặc tương tác hết các hồ sơ đủ điều kiện hiện có; các tài khoản còn lại chưa hoàn thiện hồ sơ (thiếu giới thiệu hoặc ảnh).";
      } else if (excludedByInteraction > 0) {
        emptyReason =
          "Bạn đã xem hoặc tương tác hết các hồ sơ đủ điều kiện hiện tại (các hồ sơ đã Thích, Bỏ qua, Chặn hoặc đã kết thúc kết nối sẽ không hiện lại).";
      } else if (excludedByIncomplete > 0) {
        emptyReason =
          "Chưa có hồ sơ công khai nào khác hoàn thiện đủ thông tin (tên, ngày sinh 18+, giới thiệu và ít nhất 1 ảnh).";
      } else {
        emptyReason = "Hiện chưa có tài khoản nào khác khả dụng trong hệ thống.";
      }
    }
    return {
      data,
      meta: {
        nextCursor:
          !exhausted && after
            ? Buffer.from(JSON.stringify(after)).toString("base64url")
            : null,
        radiusAvailable: !!ownLocation?.consent,
        reason: ownLocation?.consent
          ? "Chỉ lọc bán kính với hồ sơ có vị trí được đồng ý"
          : "Chưa có quyền vị trí; bán kính chưa áp dụng, không giả khoảng cách",
        ownProfileComplete: ownMissing.length === 0,
        missingRequirements: ownMissing,
        ...(emptyReason ? { emptyReason } : {}),
      },
    };
    });
  });
  app.post(
    "/v1/swipes",
    {
      schema: {
        body: object(
          {
            targetUserId: uuid,
            action: enumString(["like", "pass"]),
            gateAnswer: str(100),
          },
          ["targetUserId", "action"]
        ),
      },
    },
    async (req) => {
      const { targetUserId, action, gateAnswer } = req.body as any,
        actor = req.actor;
      if (actor === targetUserId)
        fail(422, "SELF_ACTION", "Không thể chọn chính mình");
      const id = pairDocumentId(actor, targetUserId),
        swipeRef = ctx.ref("swipes", `${actor}_${targetUserId}`),
        dayKey = new Date(ctx.config.now()).toISOString().slice(0, 10),
        likeUsageRef = ctx.ref("dailyLikeUsage", `${actor}_${dayKey}`);
      const result = await ctx.db.runTransaction(async (tx) => {
        const refs = [
          ctx.ref("users", actor),
          ctx.ref("users", targetUserId),
          ctx.ref("profiles", actor),
          ctx.ref("profiles", targetUserId),
          ctx.ref("blocks", `${actor}_${targetUserId}`),
          ctx.ref("blocks", `${targetUserId}_${actor}`),
          ctx.ref("matches", id),
          swipeRef,
          ctx.ref("swipes", `${targetUserId}_${actor}`),
          likeUsageRef,
        ];
        const docs = await tx.getAll(...refs),
          [
            ownUser,
            target,
            ownProfile,
            targetProfile,
            block,
            reverseBlock,
            match,
            swipe,
            reverseSwipe,
            likeUsage,
          ] = docs.map((x) => x.data());
        await requireTransactionSession(ctx, tx, actor, req.sessionId);
        const actorEntitlement = await getEffectiveEntitlement(ctx, actor, tx);
        if (!ctx.availableUser(target))
          fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        const ownHasMedia = await hasValidProfileMedia(
          ctx,
          actor,
          ownProfile,
          tx
        );
        const targetHasMedia = await hasValidProfileMedia(
          ctx,
          targetUserId,
          targetProfile,
          tx
        );
        const ownMissing = missingProfileRequirements(
          ctx,
          ownProfile,
          ownHasMedia
        );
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
        )
          fail(
            422,
            "PROFILE_UNAVAILABLE",
            "Hồ sơ đối phương hiện không khả dụng hoặc chưa đầy đủ"
          );
        if (match?.status === "ended")
          fail(409, "MATCH_ENDED", "Kết nối đã kết thúc; không tự match lại");
        if (swipe && swipe.action !== action)
          fail(409, "SWIPE_CONFLICT", "Đã chọn hồ sơ này");
        if (
          !swipe &&
          action === "like" &&
          targetProfile?.likeGate?.answer &&
          typeof targetProfile.likeGate.answer === "string"
        ) {
          const expected = targetProfile.likeGate.answer.trim().toLowerCase();
          const provided =
            typeof gateAnswer === "string" ? gateAnswer.trim().toLowerCase() : "";
          if (!provided || provided !== expected) {
            fail(
              422,
              "GATE_ANSWER_INCORRECT",
              "Câu trả lời câu hỏi trước khi thích chưa chính xác."
            );
          }
        }
        if (
          !swipe &&
          action === "like" &&
          actorEntitlement.plan === "free" &&
          (typeof likeUsage?.count === "number" ? likeUsage.count : 0) >= 25
        ) {
          fail(
            429,
            "LIKE_QUOTA_EXCEEDED",
            "Gói Miễn phí giới hạn 25 lượt Thích mỗi ngày. Nâng cấp Gặp Plus hoặc Gold để Thích không giới hạn."
          );
        }
        const savedSwipe = swipe ?? {
          id: uid(),
          actorId: actor,
          targetUserId,
          action,
          createdAt: ctx.date(),
        };
        let savedMatch = match;
        if (!swipe) {
          tx.create(swipeRef, savedSwipe);
          if (action === "like") {
            tx.set(likeUsageRef, {
              userId: actor,
              day: dayKey,
              count: (typeof likeUsage?.count === "number" ? likeUsage.count : 0) + 1,
              updatedAt: ctx.date(),
            });
          }
        }
        if (!match && action === "like" && (reverseSwipe?.action === "like" || reverseSwipe?.action === "super_like")) {
          savedMatch = {
            id,
            memberIds: [actor, targetUserId].sort(),
            status: "active",
            createdAt: ctx.date(),
            endedAt: null,
            lastMessageAt: null,
          };
          tx.create(ctx.ref("matches", id), savedMatch);
        }
        return { swipeId: savedSwipe.id, match: savedMatch, created: !match && !!savedMatch };
      });
      ctx.cache.invalidatePrefix(`discovery:${actor}:`);
      ctx.cache.invalidatePrefix(`discovery:${targetUserId}:`);
      if (result.created && result.match) {
        for (const memberId of result.match.memberIds) {
          ctx.cache.invalidatePrefix(`matches:${memberId}:`);
        }
        const { authenticate } = await import("./auth.js");
        for (const memberId of result.match.memberIds) {
          try {
            await requireActiveFirestoreMatch(ctx, memberId, id);
            for (const socket of ctx.io.sockets.sockets.values()) {
              if (socket.data.userId !== memberId) continue;
              try { await authenticate(ctx, socket.data.token); }
              catch { socket.disconnect(true); }
            }
            ctx.io.to(`user:${memberId}`).emit("match:created", { matchId: id });
          } catch (error: any) {
            if (!["MATCH_INACTIVE", "NOT_FOUND"].includes(error.code)) throw error;
          }
        }
      }
      return {
        data: {
          swipeId: result.swipeId,
          match: result.match
            ? await firestoreMatchDto(ctx, result.match, actor)
            : null,
        },
      };
    }
  );
  app.get("/v1/matches", async (req) => {
    const matchesCacheKey = `matches:${req.actor}:${req.url}`;
    return ctx.cache.getOrLoad(matchesCacheKey, 20_000, async () => {
    const { limit, cursor } = pagination(req.query);
    let query = ctx
      .collection("matches")
      .where("memberIds", "array-contains", req.actor)
      .where("status", "==", "active")
      .orderBy("createdAt")
      .orderBy("id")
      .limit(limit + 1);
    if (cursor) query = query.startAfter(...cursor);
    const snapshot = await query.get(),
      page = snapshot.docs.slice(0, limit);
    const data = [];
    for (const document of page) {
      try {
        const match = await requireActiveFirestoreMatch(
          ctx,
          req.actor,
          document.id
        );
        data.push(await firestoreMatchDto(ctx, match, req.actor));
      } catch (error: any) {
        if (error.code !== "MATCH_INACTIVE") throw error;
      }
    }
    return {
      data,
      meta: {
        nextCursor:
          snapshot.size > limit && page.length
            ? encodePageCursor(page.at(-1)!.data())
            : null,
      },
    };
    });
  });
  app.delete<{ Params: { id: string } }>("/v1/matches/:id", async (req) => {
    const body = req.body as any;
    if (
      body !== undefined &&
      (!body ||
        typeof body !== "object" ||
        Array.isArray(body) ||
        Object.keys(body).some((k) => k !== "reasonCode") ||
        (body.reasonCode !== undefined &&
          (typeof body.reasonCode !== "string" || body.reasonCode.length > 80)))
    )
      fail(400, "VALIDATION_ERROR", "reasonCode không hợp lệ");
    const unmatchResult = await ctx.db.runTransaction(async (tx) => {
      const match = (await tx.get(ctx.ref("matches", req.params.id))).data();
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      assertMatchMember(match, req.actor);
      const memberIds: string[] = Array.isArray(match.memberIds)
        ? match.memberIds
        : [req.actor];
      if (match.status !== "active") return { ended: false, memberIds };
      tx.update(ctx.ref("matches", req.params.id), {
        status: "ended",
        endedAt: ctx.date(),
        endedReason: "unmatched",
      });
      if (body?.reasonCode)
        tx.create(ctx.ref("unmatchFeedback", uid()), {
          matchId: match.id,
          actorId: req.actor,
          reasonCode: body.reasonCode,
          createdAt: ctx.date(),
        });
      return { ended: true, memberIds };
    });
    for (const memberId of unmatchResult.memberIds) {
      ctx.cache.invalidatePrefix(`matches:${memberId}:`);
      ctx.cache.invalidatePrefix(`media:${memberId}:`);
    }
    if (unmatchResult.ended) endFirestoreMatchRooms(ctx, req.params.id, "unmatched");
    return { data: { ended: true } };
  });
}
