import type { FastifyInstance } from "fastify";
import { writeFile, unlink } from "node:fs/promises";
import { FirestoreContext, ApiError, fail, hash, uid } from "./context.js";
import { authenticate } from "./auth.js";
import { mediaPath, readValidatedImage } from "./media.js";
import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadToCloudinary,
} from "../providers/cloudinary.js";
import { findStickerItem, getStickerCatalog } from "../providers/stickers.js";
import { messageBody, object, uuid } from "../schemas.js";
import {
  requireActiveFirestoreMatch,
  requireTransactionSession,
  pagination,
  encodePageCursor,
} from "./matching.js";

export const catalog = {
  gifs: ["coffee", "hello", "celebrate"],
  stickers: ["heart", "wave", "smile"],
};
const onlineSocketCounts = new Map<string, number>();

export function isUserOnline(userId: string): boolean {
  return (onlineSocketCounts.get(userId) ?? 0) > 0;
}

async function notifyPresence(
  ctx: FirestoreContext,
  userId: string,
  online: boolean,
  lastSeenAt: string
) {
  try {
    const snap = await ctx
      .collection("matches")
      .where("memberIds", "array-contains", userId)
      .where("status", "==", "active")
      .limit(50)
      .get();
    for (const doc of snap.docs) {
      const members = (doc.data()?.memberIds as string[] | undefined) ?? [];
      for (const memberId of members) {
        if (memberId !== userId) {
          ctx.io.to(`user:${memberId}`).emit("presence:update", {
            userId,
            online,
            lastSeenAt,
          });
        }
      }
    }
  } catch {
    // Presence notifications must never break socket lifecycle.
  }
}
async function messageContent(body: any) {
  if (body.kind === "text") {
    if (
      typeof body.text !== "string" ||
      !body.text.trim() ||
      body.payload !== undefined
    )
      fail(
        400,
        "MESSAGE_INVALID",
        "Tin nhắn text cần nội dung, không có payload"
      );
    return { text: body.text };
  }
  const payload = body.payload;
  if (body.kind === "image") {
    if (
      body.text !== undefined ||
      !payload ||
      Object.keys(payload).join(",") !== "mediaId" ||
      typeof payload.mediaId !== "string" ||
      !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(
        payload.mediaId
      )
    )
      fail(400, "IMAGE_INVALID", "Cần mediaId hợp lệ đã tải lên cho cuộc trò chuyện");
    return {
      payload: {
        mediaId: payload.mediaId,
        url: `/v1/media/${payload.mediaId}/content`,
      },
    };
  }
  if (body.kind === "location") {
    const keys = payload ? Object.keys(payload) : [];
    const allowedKeys = new Set(["latitude", "longitude", "consent", "label"]);
    if (
      body.text !== undefined ||
      !payload ||
      typeof payload.latitude !== "number" ||
      typeof payload.longitude !== "number" ||
      !Number.isFinite(payload.latitude) ||
      !Number.isFinite(payload.longitude) ||
      Math.abs(payload.latitude) > 90 ||
      Math.abs(payload.longitude) > 180 ||
      keys.some((k) => !allowedKeys.has(k)) ||
      (payload.consent !== undefined && payload.consent !== true) ||
      (payload.label !== undefined &&
        (typeof payload.label !== "string" ||
          !payload.label.trim() ||
          payload.label.trim().length > 120))
    )
      fail(400, "LOCATION_INVALID", "Cần vị trí do chính người gửi chia sẻ");
    return {
      payload: {
        latitude: payload.latitude,
        longitude: payload.longitude,
        ...(payload.consent === true ? { consent: true } : {}),
        ...(typeof payload.label === "string"
          ? { label: payload.label.trim() }
          : {}),
      },
    };
  }
  if (
    body.text !== undefined ||
    !payload ||
    Object.keys(payload).join(",") !== "catalogId" ||
    typeof payload.catalogId !== "string"
  )
    fail(400, "CATALOG_INVALID", "Chọn catalogId hợp lệ từ danh mục sticker/GIF");
  const item = await findStickerItem(body.kind, payload.catalogId);
  if (!item)
    return fail(400, "CATALOG_INVALID", "Không tìm thấy sticker/GIF trong danh mục");
  return {
    payload: {
      catalogId: item.id,
      label: item.label,
      url: item.url,
      previewUrl: item.previewUrl,
      lottieUrl: item.lottieUrl,
    },
  };
}
function messageDto(message: any) {
  const { id, matchId, senderId, clientMessageId, kind, createdAt } = message;
  return {
    id,
    matchId,
    senderId,
    clientMessageId,
    kind,
    ...(message.text !== undefined
      ? { text: message.text }
      : { payload: message.payload }),
    createdAt,
  };
}
async function pruneExpiredSockets(ctx: FirestoreContext) {
  await Promise.all(
    [...ctx.io.sockets.sockets.values()].map(async (socket) => {
      try {
        await authenticate(ctx, socket.data.token);
      } catch {
        socket.disconnect(true);
      }
    })
  );
}
export function registerFirestoreChat(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/chat/catalog", async (req) => {
    const q =
      typeof ((req.query ?? {}) as Record<string, unknown>).q === "string"
        ? String(((req.query ?? {}) as Record<string, unknown>).q)
        : undefined;
    return { data: await getStickerCatalog(q) };
  });
  app.post<{ Params: { id: string } }>(
    "/v1/matches/:id/media",
    async (req) => {
      await requireActiveFirestoreMatch(ctx, req.actor, req.params.id);
      const { bytes, type } = await readValidatedImage(req),
        id = uid(),
        storageKey = `chat-${id}.bin`,
        path = mediaPath(ctx, storageKey);
      await writeFile(path, bytes, { flag: "wx" });
      let cloudinary: { secureUrl: string; publicId: string } | null = null;
      if (isCloudinaryConfigured()) {
        cloudinary = await uploadToCloudinary(
          bytes,
          type,
          "gap-dating/chat"
        ).catch(() => null);
      }
      try {
        await ctx.db.runTransaction(async (tx) => {
          await requireActiveFirestoreMatch(ctx, req.actor, req.params.id, tx);
          await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
          tx.create(ctx.ref("media", id), {
            userId: req.actor,
            matchId: req.params.id,
            storageKey,
            kind: "image",
            mime: type,
            scope: "chat",
            moderationStatus: "unreviewed",
            sensitive: false,
            ...(cloudinary
              ? {
                  externalUrl: cloudinary.secureUrl,
                  cloudinaryPublicId: cloudinary.publicId,
                }
              : {}),
            createdAt: ctx.date(),
          });
        });
        return {
          data: { id, kind: "image" as const, url: `/v1/media/${id}/content` },
        };
      } catch (error) {
        await unlink(path).catch(() => {});
        if (cloudinary?.publicId) {
          await deleteFromCloudinary(cloudinary.publicId).catch(() => {});
        }
        throw error;
      }
    }
  );
  app.get<{ Params: { id: string } }>(
    "/v1/matches/:id/messages",
    async (req) => {
      const { limit, cursor } = pagination(req.query);
      // The read transaction rejects a concurrent lifecycle update before returning history.
      const { rows, otherReadAt } = await ctx.db.runTransaction(async (tx) => {
        const match = await requireActiveFirestoreMatch(
          ctx,
          req.actor,
          req.params.id,
          tx
        );
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const otherId = match.memberIds.find((id: string) => id !== req.actor);
        const otherCursorDoc = otherId
          ? await tx.get(ctx.ref("readCursors", `${otherId}_${req.params.id}`))
          : null;
        let query = ctx
          .collection("messages")
          .where("matchId", "==", req.params.id)
          .orderBy("createdAt")
          .orderBy("id")
          .limit(limit + 1);
        if (cursor) query = query.startAfter(...cursor);
        const docs = (await tx.get(query)).docs.map((document) =>
          document.data()
        );
        return {
          rows: docs,
          otherReadAt:
            typeof otherCursorDoc?.data()?.readAt === "string"
              ? (otherCursorDoc.data()!.readAt as string)
              : null,
        };
      });
      const page = rows.slice(0, limit);
      return {
        data: page.map(messageDto),
        meta: {
          nextCursor:
            rows.length > limit && page.length
              ? encodePageCursor(page.at(-1)!)
              : null,
          otherReadAt,
        },
      };
    }
  );
  app.post<{ Params: { id: string } }>(
    "/v1/matches/:id/messages",
    { schema: { body: messageBody } },
    async (req) => {
      const body = req.body as any,
        content = await messageContent(body),
        contentKey = JSON.stringify({ kind: body.kind, ...content });
      const key = hash(`${req.actor}:${body.clientMessageId}`),
        messageId = uid();
      const result = await ctx.db.runTransaction(async (tx) => {
        const match = await requireActiveFirestoreMatch(
          ctx,
          req.actor,
          req.params.id,
          tx
        );
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (body.kind === "image") {
          const mediaDoc = (
            await tx.get(ctx.ref("media", body.payload.mediaId))
          ).data();
          if (
            !mediaDoc ||
            mediaDoc.scope !== "chat" ||
            mediaDoc.userId !== req.actor ||
            mediaDoc.matchId !== req.params.id
          ) {
            fail(404, "NOT_FOUND", "Không tìm thấy ảnh trong cuộc trò chuyện");
          }
        }
        const existing = (await tx.get(ctx.ref("messageKeys", key))).data();
        if (existing) {
          if (
            existing.matchId !== req.params.id ||
            existing.contentKey !== contentKey
          )
            fail(
              409,
              "MESSAGE_RETRY_CONFLICT",
              "clientMessageId đã có nội dung khác"
            );
          const saved = (
            await tx.get(ctx.ref("messages", existing.messageId))
          ).data();
          if (!saved)
            fail(
              500,
              "MESSAGE_STORAGE_ERROR",
              "Không tìm thấy tin nhắn đã ghi"
            );
          return { message: saved, created: false };
        }
        const createdAt = new Date(
          Math.max(
            ctx.config.now(),
            match.lastMessageAt ? Date.parse(match.lastMessageAt) + 1 : 0
          )
        ).toISOString();
        const message = {
          id: messageId,
          matchId: req.params.id,
          senderId: req.actor,
          clientMessageId: body.clientMessageId,
          kind: body.kind,
          ...content,
          createdAt,
        };
        tx.create(ctx.ref("messages", messageId), message);
        tx.create(ctx.ref("messageKeys", key), {
          messageId,
          matchId: req.params.id,
          contentKey,
        });
        tx.update(ctx.ref("matches", req.params.id), {
          lastMessageAt: createdAt,
          lastMessage: {
            id: messageId,
            kind: body.kind,
            ...(typeof message.text === "string" ? { text: message.text } : {}),
            senderId: req.actor,
            createdAt,
          },
        });
        return { message, created: true };
      });
      if (result.created) {
        await pruneExpiredSockets(ctx);
        try {
          await requireActiveFirestoreMatch(ctx, req.actor, req.params.id);
          ctx.io
            .to(`match:${req.params.id}`)
            .emit("message:created", messageDto(result.message));
        } catch (error) {
          if (!(error instanceof ApiError) || error.code !== "MATCH_INACTIVE")
            throw error;
        }
      }
      return { data: messageDto(result.message) };
    }
  );
  app.post<{ Params: { id: string } }>(
    "/v1/matches/:id/read",
    { schema: { body: object({ messageId: uuid }, []) } },
    async (req) => {
      const messageId = (req.body as any)?.messageId;
      await ctx.db.runTransaction(async (tx) => {
        await requireActiveFirestoreMatch(ctx, req.actor, req.params.id, tx);
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (messageId) {
          const message = (await tx.get(ctx.ref("messages", messageId))).data();
          if (message?.matchId !== req.params.id)
            fail(404, "NOT_FOUND", "Không tìm thấy tin nhắn");
        }
        tx.set(ctx.ref("readCursors", `${req.actor}_${req.params.id}`), {
          userId: req.actor,
          matchId: req.params.id,
          messageId: messageId ?? null,
          readAt: ctx.date(),
        });
      });
      ctx.cache.invalidatePrefix(`matches:${req.actor}:`);
      return { data: { read: true } };
    }
  );
  app.post<{ Params: { id: string; messageId: string } }>(
    "/v1/matches/:id/messages/:messageId/flag-media",
    async (req) => {
      const updated = await ctx.db.runTransaction(async (tx) => {
        await requireActiveFirestoreMatch(ctx, req.actor, req.params.id, tx);
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const msgRef = ctx.ref("messages", req.params.messageId);
        const msg = (await tx.get(msgRef)).data();
        if (!msg || msg.matchId !== req.params.id || msg.kind !== "image") {
          return fail(404, "NOT_FOUND", "Không tìm thấy tin nhắn ảnh");
        }
        const mediaId =
          typeof msg.payload?.mediaId === "string" ? msg.payload.mediaId : null;
        const mediaRef = mediaId ? ctx.ref("media", mediaId) : null;
        const mediaSnap = mediaRef ? await tx.get(mediaRef) : null;
        const flaggedAt = ctx.date();
        const nextPayload = {
          ...(msg.payload ?? {}),
          sensitive: true,
          flaggedBy: req.actor,
          flaggedAt,
        };
        tx.update(msgRef, { payload: nextPayload });
        if (mediaRef && mediaSnap?.exists) {
          tx.update(mediaRef, {
            sensitive: true,
            moderationStatus: "flagged",
            flaggedAt,
          });
        }
        return { ...msg, payload: nextPayload };
      });
      ctx.cache.invalidatePrefix("media:");
      const dto = messageDto(updated);
      ctx.io?.to(`match:${req.params.id}`).emit("message:updated", dto);
      return { data: dto };
    }
  );
}

export function configureFirestoreSocket(ctx: FirestoreContext) {
  const io = ctx.io;
  io.use((socket, next) => {
    void authenticate(ctx, socket.handshake.auth.token)
      .then((session) => {
        socket.data.userId = session.userId;
        socket.data.sessionId = session.sessionKey;
        socket.data.token = socket.handshake.auth.token;
        socket.data.expiresAt = session.expiresAt;
        next();
      })
      .catch((error) =>
        next(
          Object.assign(new Error("UNAUTHORIZED"), {
            data: { code: "UNAUTHORIZED", message: error.message },
          })
        )
      );
  });
  io.on("connection", (socket) => {
    const expiry = setTimeout(
      () => socket.disconnect(true),
      Math.max(1, socket.data.expiresAt - ctx.config.now())
    );
    expiry.unref();
    const subscriptions = new Map<string, () => void>();
    const pendingSubscriptions = new Map<string, number>();
    let closed = false;
    const connectedUserId = String(socket.data.userId);
    const prevOnlineCount = onlineSocketCounts.get(connectedUserId) ?? 0;
    onlineSocketCounts.set(connectedUserId, prevOnlineCount + 1);
    if (prevOnlineCount === 0) {
      const nowIso = ctx.date();
      void notifyPresence(ctx, connectedUserId, true, nowIso);
      ctx
        .ref("users", connectedUserId)
        .update({ lastSeenAt: nowIso })
        .catch(() => {});
    }
    void socket.join(`user:${socket.data.userId}`);
    // Membership query observes committed matches from other backend processes.
    // Use ascending limit(50) to match the existing Cloud Firestore composite index
    // (memberIds CONTAINS, status ASC, createdAt ASC, id ASC); never disconnect on listener error.
    const connectedAtMs = ctx.config.now();
    let initialMatchesSeen = false;
    const stopNewMatches = ctx.collection("matches")
      .where("memberIds", "array-contains", socket.data.userId)
      .where("status", "==", "active")
      .orderBy("createdAt").orderBy("id").limit(50)
      .onSnapshot(snapshot => {
        const isInitial = !initialMatchesSeen;
        initialMatchesSeen = true;
        for (const change of snapshot.docChanges()) {
          if (change.type !== "added" || change.doc.data().status !== "active") continue;
          if (isInitial) {
            const createdMs = Date.parse(String(change.doc.data().createdAt ?? ""));
            if (!Number.isFinite(createdMs) || createdMs < connectedAtMs - 2000) continue;
          }
          void (async () => {
            await authenticate(ctx, socket.data.token);
            await requireActiveFirestoreMatch(ctx, socket.data.userId, change.doc.id);
            if (!closed && socket.connected) socket.emit("match:created", { matchId: change.doc.id });
          })().catch(() => {});
        }
      }, () => {});
    socket.on("disconnect", () => {
      closed = true;
      clearTimeout(expiry);
      stopNewMatches();
      for (const unsubscribe of subscriptions.values()) unsubscribe();
      subscriptions.clear();
      const remaining = (onlineSocketCounts.get(connectedUserId) ?? 1) - 1;
      if (remaining <= 0) {
        onlineSocketCounts.delete(connectedUserId);
        const nowIso = ctx.date();
        void notifyPresence(ctx, connectedUserId, false, nowIso);
        ctx
          .ref("users", connectedUserId)
          .update({ lastSeenAt: nowIso })
          .catch(() => {});
      } else {
        onlineSocketCounts.set(connectedUserId, remaining);
      }
    });
    socket.on("match:typing", (body: any) => {
      if (
        closed ||
        !socket.connected ||
        !body ||
        typeof body.matchId !== "string" ||
        !/^[\da-f-]{36}$/i.test(body.matchId)
      ) {
        return;
      }
      const room = `match:${body.matchId}`;
      if (!socket.rooms.has(room)) {
        return;
      }
      socket.to(room).emit("match:typing", {
        matchId: body.matchId,
        userId: socket.data.userId,
        typing: Boolean(body.typing),
      });
    });
    socket.on("match:subscribe", (body: any, ack: any) => {
      if (typeof ack !== "function") return;
      let reservedMatchId: string | undefined;
      void (async () => {
        await authenticate(ctx, socket.data.token);
        if (
          !body ||
          typeof body.matchId !== "string" ||
          !/^[\da-f-]{36}$/i.test(body.matchId) ||
          Object.keys(body).some((key) => key !== "matchId")
        )
          fail(400, "VALIDATION_ERROR", "Thiếu matchId hợp lệ");
        const room = `match:${body.matchId}`;
        if (subscriptions.has(body.matchId) && socket.rooms.has(room)) {
          await requireActiveFirestoreMatch(
            ctx,
            socket.data.userId,
            body.matchId
          );
          if (closed || !socket.connected) return;
          ack({ ok: true });
          return;
        }
        const occupied = new Set([
          ...subscriptions.keys(),
          ...pendingSubscriptions.keys(),
        ]);
        if (!occupied.has(body.matchId) && occupied.size >= 50)
          fail(429, "SUBSCRIPTION_LIMIT", "Quá nhiều kết nối hội thoại");
        // Reserve before awaiting membership/room joins: concurrent requests must
        // count in the same cap, including duplicate requests for one match.
        reservedMatchId = body.matchId;
        pendingSubscriptions.set(body.matchId, (pendingSubscriptions.get(body.matchId) ?? 0) + 1);
        await requireActiveFirestoreMatch(
          ctx,
          socket.data.userId,
          body.matchId
        );
        if (closed || !socket.connected) {
          await socket.leave(room);
          return;
        }
        await socket.join(room);
        if (closed || !socket.connected) {
          await socket.leave(room);
          return;
        }
        // Joining is asynchronous; recheck after joining so a concurrent end cannot retain the room.
        await requireActiveFirestoreMatch(
          ctx,
          socket.data.userId,
          body.matchId
        );
        if (closed || !socket.connected) {
          await socket.leave(room);
          return;
        }
        if (!subscriptions.has(body.matchId)) {
          const unsubscribe = ctx.ref("matches", body.matchId).onSnapshot(
            (snapshot) => {
              if (snapshot.data()?.status !== "active") {
                // A listener can observe commit before the HTTP post-commit callback.
                // Deliver lifecycle before leaving, including for another backend's commit.
                socket.emit("match:ended", {
                  matchId: body.matchId,
                  reason:
                    snapshot.data()?.endedReason === "blocked"
                      ? "blocked"
                      : "unmatched",
                });
                void socket.leave(room);
                subscriptions.get(body.matchId)?.();
                subscriptions.delete(body.matchId);
              }
            },
            () => {
              void socket.leave(room);
              subscriptions.get(body.matchId)?.();
              subscriptions.delete(body.matchId);
            }
          );
          subscriptions.set(body.matchId, unsubscribe);
        }
        ack({ ok: true });
      })().catch((error) => {
        if (body?.matchId) void socket.leave(`match:${body.matchId}`);
        if (closed || !socket.connected) return;
        ack({
          ok: false,
          error: { code: error.code ?? "FORBIDDEN", message: error.message },
        });
        if (error.status === 401) socket.disconnect(true);
      }).finally(() => {
        if (reservedMatchId !== undefined) {
          const remaining = (pendingSubscriptions.get(reservedMatchId) ?? 1) - 1;
          if (remaining) pendingSubscriptions.set(reservedMatchId, remaining);
          else pendingSubscriptions.delete(reservedMatchId);
        }
      });
    });
  });
  let sweeping: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (!sweeping) {
      sweeping = pruneExpiredSockets(ctx)
        .catch(() => {})
        .finally(() => {
          sweeping = undefined;
        });
    }
  }, 1000);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await sweeping;
  };
}
