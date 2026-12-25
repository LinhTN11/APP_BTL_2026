import type { FastifyInstance, FastifyRequest } from "fastify";
import { createReadStream } from "node:fs";
import { writeFile, unlink, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { FirestoreContext, fail, uid } from "./context.js";
import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadToCloudinary,
} from "../providers/cloudinary.js";
import { object, uuid } from "../schemas.js";
import {
  pairDocumentId,
  requireActiveFirestoreMatch,
  requireTransactionSession,
} from "./matching.js";

export async function readValidatedImage(req: FastifyRequest) {
  let result: { bytes: Buffer; type: string } | undefined;
  for await (const part of req.parts()) {
    if (part.type !== "file" || part.fieldname !== "file" || result)
      return fail(400, "FILE_REQUIRED", "Dùng đúng một multipart field file");
    const bytes = await part.toBuffer();
    if (part.file.truncated || bytes.length > 10 * 1024 * 1024)
      fail(413, "UPLOAD_TOO_LARGE", "Ảnh tối đa 10MB");
    const type = bytes
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ? "image/png"
      : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? "image/jpeg"
      : bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP"
      ? "image/webp"
      : null;
    if (!type || type !== part.mimetype)
      return fail(
        422,
        "MEDIA_UNSUPPORTED",
        "Chỉ hỗ trợ JPEG, PNG, WebP có chữ ký hợp lệ; video chưa có xác thực thời lượng"
      );
    result = { bytes, type };
  }
  if (!result) return fail(400, "FILE_REQUIRED", "Dùng multipart field file");
  return result;
}
export function mediaPath(ctx: FirestoreContext, key: string) {
  if (!/^(?:seed-[ABCD]\.png|(?:(?:selfie|chat)-)?[a-f0-9-]{36}\.bin)$/.test(key))
    return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
  return join(ctx.config.dataDir, "media", key);
}
export function registerFirestoreMedia(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.post("/v1/me/media", async (req) => {
    const { bytes, type } = await readValidatedImage(req),
      id = uid(),
      storageKey = `${id}.bin`,
      path = mediaPath(ctx, storageKey);
    await writeFile(path, bytes, { flag: "wx" });
    let cloudinary: { secureUrl: string; publicId: string } | null = null;
    if (isCloudinaryConfigured()) {
      cloudinary = await uploadToCloudinary(bytes, type, "gap-dating/profiles").catch(() => null);
    }
    try {
      const position = await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("profiles", req.actor),
          p = (await tx.get(ref)).data();
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (!p) return fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        const ids: string[] = p.mediaIds ?? [];
        if (ids.length >= 9) fail(422, "MEDIA_LIMIT", "Tối đa 9 ảnh");
        // Profile document is the shared lock for quota, removal and ordering.
        const verificationPatch =
          p.verification &&
          (p.verification.status === "verified" ||
            p.verification.status === "pending")
            ? {
                verification: {
                  status: "not_submitted",
                  mode: p.verification.mode ?? "demo",
                  invalidatedAt: ctx.date(),
                  reason: "profile_media_changed",
                },
              }
            : {};
        tx.update(ref, { mediaIds: [...ids, id], ...verificationPatch });
        tx.create(ctx.ref("media", id), {
          userId: req.actor,
          storageKey,
          kind: "image",
          mime: type,
          position: ids.length,
          scope: "profile",
          ...(cloudinary
            ? {
                externalUrl: cloudinary.secureUrl,
                cloudinaryPublicId: cloudinary.publicId,
              }
            : {}),
          createdAt: ctx.date(),
        });
        return ids.length;
      });
      ctx.cache.invalidatePrefix("discovery:");
      return {
        data: { id, kind: "image", url: `/v1/media/${id}/content`, position },
      };
    } catch (error) {
      await unlink(path).catch(() => {});
      if (cloudinary?.publicId) {
        await deleteFromCloudinary(cloudinary.publicId).catch(() => {});
      }
      throw error;
    }
  });
  app.patch(
    "/v1/me/media/order",
    {
      schema: {
        body: object({
          mediaIds: {
            type: "array",
            maxItems: 9,
            uniqueItems: true,
            items: uuid,
          },
        }),
      },
    },
    async (req) => {
      const ids = (req.body as any).mediaIds as string[];
      await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("profiles", req.actor),
          p = (await tx.get(ref)).data(),
          old: string[] = p?.mediaIds ?? [];
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        if (
          !p ||
          ids.length !== old.length ||
          ids.some((id) => !old.includes(id))
        )
          fail(422, "MEDIA_ORDER_INVALID", "Cần đủ đúng các ảnh của bạn");
        const docs = ids.length
          ? await tx.getAll(...ids.map((id) => ctx.ref("media", id)))
          : [];
        if (
          docs.some(
            (d) =>
              !d.exists ||
              d.data()!.userId !== req.actor ||
              d.data()!.scope !== "profile"
          )
        )
          fail(422, "MEDIA_ORDER_INVALID", "Cần đủ đúng các ảnh của bạn");
        const verificationPatch =
          p?.verification &&
          (p.verification.status === "verified" ||
            p.verification.status === "pending")
            ? {
                verification: {
                  status: "not_submitted",
                  mode: p.verification.mode ?? "demo",
                  invalidatedAt: ctx.date(),
                  reason: "profile_media_changed",
                },
              }
            : {};
        tx.update(ref, { mediaIds: ids, ...verificationPatch });
        ids.forEach((id, position) =>
          tx.update(ctx.ref("media", id), { position })
        );
      });
      return { data: (await ctx.profile(req.actor, true)).media };
    }
  );
  app.patch<{ Params: { id: string } }>(
    "/v1/me/media/:id",
    {
      schema: {
        body: object({
          caption: {
            anyOf: [{ type: "string", maxLength: 24 }, { type: "null" }],
          },
        }),
      },
    },
    async (req) => {
      const raw = (req.body as { caption?: string | null }).caption;
      const cleaned =
        typeof raw === "string" && raw.trim().length > 0
          ? raw.trim().slice(0, 24)
          : null;
      const updated = await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("media", req.params.id);
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const snap = await tx.get(ref);
        const data = snap.data();
        if (!data || data.userId !== req.actor || data.scope !== "profile") {
          return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
        }
        tx.update(ref, { caption: cleaned });
        const v =
          typeof data.updatedAt === "string" && data.updatedAt
            ? `?v=${encodeURIComponent(data.updatedAt)}`
            : "";
        return {
          id: req.params.id,
          kind: data.kind,
          url: `/v1/media/${req.params.id}/content${v}`,
          position: data.position,
          caption: cleaned,
        };
      });
      return { data: updated };
    }
  );
  app.put<{ Params: { id: string } }>("/v1/me/media/:id", async (req) => {
    const { bytes, type } = await readValidatedImage(req);
    const newStorageKey = `${uid()}.bin`;
    const newPath = mediaPath(ctx, newStorageKey);
    const updatedAt = ctx.date();
    await writeFile(newPath, bytes, { flag: "wx" });
    let cloudinary: { secureUrl: string; publicId: string } | null = null;
    if (isCloudinaryConfigured()) {
      cloudinary = await uploadToCloudinary(
        bytes,
        type,
        "gap-dating/profiles"
      ).catch(() => null);
    }
    let result: {
      oldStorageKey: string;
      oldCloudinaryPublicId: string | null;
      position: number;
      caption: string | null;
    };
    try {
      result = await ctx.db.runTransaction(async (tx) => {
        const ref = ctx.ref("media", req.params.id),
          pRef = ctx.ref("profiles", req.actor),
          [m, p] = await tx.getAll(ref, pRef);
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const data = m.data();
        if (!data || data.userId !== req.actor || data.scope !== "profile") {
          return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
        }
        const pData = p.data();
        const verificationPatch =
          pData?.verification &&
          (pData.verification.status === "verified" ||
            pData.verification.status === "pending")
            ? {
                verification: {
                  status: "not_submitted",
                  mode: pData.verification.mode ?? "demo",
                  invalidatedAt: updatedAt,
                  reason: "profile_media_changed",
                },
              }
            : {};
        tx.update(ref, {
          storageKey: newStorageKey,
          mime: type,
          updatedAt,
          externalUrl: cloudinary ? cloudinary.secureUrl : FieldValue.delete(),
          cloudinaryPublicId: cloudinary
            ? cloudinary.publicId
            : FieldValue.delete(),
        });
        if (Object.keys(verificationPatch).length > 0) {
          tx.update(pRef, verificationPatch);
        }
        return {
          oldStorageKey: data.storageKey as string,
          oldCloudinaryPublicId:
            typeof data.cloudinaryPublicId === "string"
              ? data.cloudinaryPublicId
              : null,
          position: data.position as number,
          caption:
            typeof data.caption === "string" && data.caption.trim()
              ? data.caption.trim()
              : null,
        };
      });
    } catch (error) {
      await unlink(newPath).catch(() => {});
      if (cloudinary?.publicId) {
        await deleteFromCloudinary(cloudinary.publicId).catch(() => {});
      }
      throw error;
    }
    ctx.cache.invalidatePrefix("media:");
    ctx.cache.invalidatePrefix("discovery:");
    if (result.oldStorageKey && !result.oldStorageKey.startsWith("seed-")) {
      await unlink(mediaPath(ctx, result.oldStorageKey)).catch(() => {});
    }
    if (result.oldCloudinaryPublicId) {
      await deleteFromCloudinary(result.oldCloudinaryPublicId).catch(() => {});
    }
    return {
      data: {
        id: req.params.id,
        kind: "image",
        url: `/v1/media/${req.params.id}/content?v=${encodeURIComponent(updatedAt)}`,
        position: result.position,
        caption: result.caption,
      },
    };
  });
  app.delete<{ Params: { id: string } }>("/v1/me/media/:id", async (req) => {
    const deleted = await ctx.db.runTransaction(async (tx) => {
      const ref = ctx.ref("media", req.params.id),
        pRef = ctx.ref("profiles", req.actor),
        [m, p] = await tx.getAll(ref, pRef);
      await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
      const data = m.data();
      if (!data || data.userId !== req.actor || data.scope !== "profile")
        return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
      const ids: string[] = (p.data()?.mediaIds ?? []).filter(
        (id: string) => id !== req.params.id
      );
      const rest = ids.length
        ? await tx.getAll(...ids.map((id) => ctx.ref("media", id)))
        : [];
      const pData = p.data();
      const verificationPatch =
        pData?.verification &&
        (pData.verification.status === "verified" ||
          pData.verification.status === "pending")
          ? {
              verification: {
                status: "not_submitted",
                mode: pData.verification.mode ?? "demo",
                invalidatedAt: ctx.date(),
                reason: "profile_media_changed",
              },
            }
          : {};
      tx.update(pRef, { mediaIds: ids, ...verificationPatch });
      tx.delete(ref);
      rest.forEach((d, i) => {
        if (d.exists) tx.update(d.ref, { position: i });
      });
      return {
        storageKey: data.storageKey as string,
        cloudinaryPublicId:
          typeof data.cloudinaryPublicId === "string"
            ? data.cloudinaryPublicId
            : null,
      };
    });
    ctx.cache.invalidatePrefix("media:");
    ctx.cache.invalidatePrefix("discovery:");
    if (deleted.storageKey && !deleted.storageKey.startsWith("seed-")) {
      await unlink(mediaPath(ctx, deleted.storageKey)).catch(() => {});
    }
    if (deleted.cloudinaryPublicId) {
      await deleteFromCloudinary(deleted.cloudinaryPublicId).catch(() => {});
    }
    return { data: { deleted: true } };
  });
  app.get<{ Params: { id: string } }>(
    "/v1/media/:id/content",
    async (req, reply) => {
      const m = await ctx.cache.getOrLoad(
        `media:${req.actor}:${req.params.id}`,
        120_000,
        () =>
          ctx.db.runTransaction(async (tx) => {
            const media = (await tx.get(ctx.ref("media", req.params.id))).data();
            if (
              !media ||
              (media.scope !== "profile" && media.scope !== "chat") ||
              (!ctx.config.demoMode && media.mode === "demo")
            )
              return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
            if (media.scope === "chat") {
              await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
              if (typeof media.matchId !== "string") {
                return fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
              }
              await requireActiveFirestoreMatch(ctx, req.actor, media.matchId, tx);
              return media;
            }
            if (media.userId !== req.actor) {
              const pair = pairDocumentId(req.actor, media.userId);
              const [user, p, b1, b2, match] = await tx.getAll(
                ctx.ref("users", media.userId),
                ctx.ref("profiles", media.userId),
                ctx.ref("blocks", `${req.actor}_${media.userId}`),
                ctx.ref("blocks", `${media.userId}_${req.actor}`),
                ctx.ref("matches", pair)
              );
              const profile = p.data();
              if (
                !ctx.availableUser(user.data()) ||
                !profile ||
                profile.visibility !== "public" ||
                b1.exists ||
                b2.exists ||
                match.data()?.status === "ended" ||
                !profile.dateOfBirth ||
                ctx.age(profile.dateOfBirth) < 18 ||
                !profile.displayName.trim() ||
                !profile.bio.trim() ||
                !(profile.mediaIds ?? []).includes(req.params.id)
              )
                fail(404, "NOT_FOUND", "Không tìm thấy ảnh");
            }
            return media;
          }),
      );
      const externalUrl =
        typeof m.externalUrl === "string" && /^https:\/\//.test(m.externalUrl)
          ? m.externalUrl
          : null;
      if (externalUrl && externalUrl.startsWith("https://res.cloudinary.com/")) {
        reply.header("Cache-Control", "private, max-age=300");
        return reply.redirect(externalUrl);
      }
      const candidatePaths = m.storageKey
        ? [
            mediaPath(ctx, m.storageKey),
            join(resolve(ctx.config.dataDir, "..", "..", "data", "media"), m.storageKey),
          ]
        : [];
      for (const candidate of candidatePaths) {
        try {
          await stat(candidate);
          reply
            .header("Cache-Control", "private, max-age=300")
            .type(m.mime || "image/jpeg");
          return reply.send(createReadStream(candidate));
        } catch {
          // Try next fallback location
        }
      }
      if (externalUrl) {
        reply.header("Cache-Control", "private, max-age=300");
        return reply.redirect(externalUrl);
      }
      return fail(404, "NOT_FOUND", "Tệp ảnh không còn trên máy chủ media");
    }
  );
  app.post("/v1/me/verification/selfie", async (req) => {
    if (!ctx.config.demoMode)
      fail(503, "PROVIDER_UNAVAILABLE", "Quy trình selfie demo đã tắt");
    const { bytes } = await readValidatedImage(req),
      id = uid(),
      storageKey = `selfie-${id}.bin`,
      path = mediaPath(ctx, storageKey),
      submittedAt = ctx.date();
    await writeFile(path, bytes, { flag: "wx" });
    try {
      await ctx.db.runTransaction(async (tx) => {
        const profile = ctx.ref("profiles", req.actor);
        if (!(await tx.get(profile)).exists)
          return fail(404, "NOT_FOUND", "Không tìm thấy hồ sơ");
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        tx.create(ctx.ref("verificationRequests", id), {
          userId: req.actor,
          storageKey,
          status: "pending",
          mode: "demo",
          submittedAt,
        });
        tx.update(profile, {
          verification: { status: "pending", mode: "demo", submittedAt },
        });
      });
    } catch (error) {
      await unlink(path).catch(() => {});
      throw error;
    }
    return { data: { status: "pending", mode: "demo", submittedAt } };
  });
  app.get("/v1/me/verification", async (req) => {
    if (!ctx.config.demoMode) fail(503, "PROVIDER_UNAVAILABLE", "Selfie provider unavailable");
    const p = (await ctx.ref("profiles", req.actor).get()).data();
    return {
      data: p?.verification ?? { status: "not_submitted", mode: "demo" },
    };
  });
}
