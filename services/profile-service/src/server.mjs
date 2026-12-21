import http from "node:http";
import crypto from "node:crypto";
import { loadDb, saveDb } from "./store.mjs";

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "0.0.0.0";
const JWT_TTL_SECONDS = Number(process.env.JWT_TTL_SECONDS || 86400);
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_MEDIA_ITEMS = 9;
const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

function getJwtSecret() {
  return process.env.JWT_SECRET || "gap-dev-jwt-secret-key";
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64url");
}

function signJwt(payload) {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const nowSec = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({ ...payload, iat: nowSec, exp: nowSec + JWT_TTL_SECONDS })
  );
  const signature = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`${header}.${body}`)
    .digest("base64url");
  return `${header}.${body}.${signature}`;
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw { status: 400, code: "INVALID_JSON", message: "Payload JSON không hợp lệ." };
  }
}

function getBearerToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

async function maybeDelay(req) {
  const headerDelay = Number(req.headers["x-simulate-delay-ms"] || 0);
  const envDelay = Number(process.env.SIMULATE_DELAY_MS || 0);
  const delayMs = headerDelay > 0 ? headerDelay : envDelay;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}

function getUserIdFromHeaders(req, db) {
  const forwardedUserId = req.headers["x-user-id"];
  if (typeof forwardedUserId === "string" && forwardedUserId.trim()) {
    return forwardedUserId.trim();
  }
  const token = getBearerToken(req);
  if (!token) return null;
  const session = db.sessions.find((s) => s.token === token);
  return session ? session.userId : null;
}

export function createProfileServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;
    const method = req.method || "GET";

    try {
      await maybeDelay(req);

      if (method === "GET" && pathname === "/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "profile-service",
          modules: ["auth", "profiles", "media", "preferences", "location"],
          delayMs: Number(process.env.SIMULATE_DELAY_MS || 0),
          timestamp: new Date().toISOString()
        });
      }

      // === 1. XÁC THỰC (AUTH) ===
      if (method === "POST" && pathname === "/v1/auth/session") {
        const body = await readBody(req);
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!email || !email.includes("@")) {
          return sendJson(res, 400, {
            error: "VALIDATION_ERROR",
            message: "Email không hợp lệ."
          });
        }

        const db = await loadDb();
        let user = db.users.find((u) => u.email === email);
        if (!user) {
          user = {
            id: `usr_${crypto.randomUUID().slice(0, 8)}`,
            email,
            createdAt: new Date().toISOString()
          };
          db.users.push(user);
        }

        const token = signJwt({ sub: user.id, email: user.email });
        db.sessions.push({
          token,
          userId: user.id,
          createdAt: new Date().toISOString()
        });
        await saveDb(db);

        return sendJson(res, 201, {
          userId: user.id,
          email: user.email,
          tokenType: "Bearer",
          sessionToken: token
        });
      }

      if (method === "POST" && pathname === "/v1/auth/introspect") {
        const body = await readBody(req);
        const token = typeof body.token === "string" ? body.token.trim() : getBearerToken(req);
        if (!token) {
          return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Thiếu token xác thực." });
        }
        const db = await loadDb();
        const session = db.sessions.find((s) => s.token === token);
        if (!session) {
          return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Session không hợp lệ." });
        }
        return sendJson(res, 200, { active: true, userId: session.userId });
      }

      // === 2. HỒ SƠ (PROFILES) ===
      if (method === "GET" && pathname === "/v1/profiles/me") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) {
          return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập để xem hồ sơ." });
        }
        const profile = db.profiles.find((p) => p.userId === userId);
        if (!profile) {
          return sendJson(res, 404, { error: "PROFILE_NOT_FOUND", message: "Bạn chưa khởi tạo hồ sơ." });
        }
        const media = db.media.filter((m) => m.userId === userId);
        const preferences = db.preferences.find((pr) => pr.userId === userId) || null;
        const location = db.locations.find((l) => l.userId === userId) || null;
        return sendJson(res, 200, { profile, media, preferences, location });
      }

      if (method === "PUT" && pathname === "/v1/profiles/me") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) {
          return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập để cập nhật hồ sơ." });
        }

        const body = await readBody(req);
        const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
        const age = Number(body.age);
        const gender = typeof body.gender === "string" ? body.gender.trim() : "";
        const bio = typeof body.bio === "string" ? body.bio.trim() : "";
        const heightCm = body.heightCm !== undefined ? Number(body.heightCm) : null;
        const interests = Array.isArray(body.interests)
          ? body.interests.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim())
          : [];

        if (!Number.isFinite(age) || age < 18 || age > 100) {
          return sendJson(res, 422, {
            error: "UNDERAGE_OR_INVALID_AGE",
            message: "Quy tắc nghiệp vụ: Người dùng phải từ 18 đến 100 tuổi."
          });
        }

        if (displayName.length < 2 || !gender || bio.length < 5) {
          return sendJson(res, 400, {
            error: "PROFILE_INCOMPLETE",
            message: "Hồ sơ tối thiểu cần displayName (>=2 ký tự), gender và bio (>=5 ký tự)."
          });
        }

        const now = new Date().toISOString();
        const existingIndex = db.profiles.findIndex((p) => p.userId === userId);
        const existing = existingIndex >= 0 ? db.profiles[existingIndex] : null;
        const nextProfile = {
          userId,
          displayName,
          age,
          gender,
          bio,
          heightCm: Number.isFinite(heightCm) ? heightCm : existing?.heightCm ?? 168,
          interests,
          matchCount: existing ? existing.matchCount : 0,
          lastMatchedAt: existing ? existing.lastMatchedAt : null,
          updatedAt: now,
          createdAt: existing ? existing.createdAt : now
        };

        if (existingIndex >= 0) {
          db.profiles[existingIndex] = nextProfile;
        } else {
          db.profiles.push(nextProfile);
        }
        await saveDb(db);

        return sendJson(res, existing ? 200 : 201, { profile: nextProfile });
      }

      // === 3. MEDIA (UPLOAD & QUẢN LÝ ẢNH CÁ NHÂN) ===
      if (method === "GET" && pathname === "/v1/me/media") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });
        const items = db.media.filter((m) => m.userId === userId);
        return sendJson(res, 200, { media: items, count: items.length, maxItems: MAX_MEDIA_ITEMS });
      }

      if (method === "POST" && pathname === "/v1/me/media") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });

        const body = await readBody(req);
        const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
        const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
        const sizeBytes = Number(body.sizeBytes);

        if (!fileName || !mimeType || !Number.isFinite(sizeBytes) || sizeBytes <= 0) {
          return sendJson(res, 400, {
            error: "VALIDATION_ERROR",
            message: "Cần fileName, mimeType và sizeBytes (> 0)."
          });
        }
        if (!ALLOWED_MIME_TYPES.has(mimeType)) {
          return sendJson(res, 422, {
            error: "MEDIA_UNSUPPORTED",
            message: "Quy tắc nghiệp vụ: Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP."
          });
        }
        if (sizeBytes > MAX_MEDIA_BYTES) {
          return sendJson(res, 413, {
            error: "UPLOAD_TOO_LARGE",
            message: "Quy tắc nghiệp vụ: Dung lượng mỗi ảnh không vượt quá 10 MB."
          });
        }
        const userMedia = db.media.filter((m) => m.userId === userId);
        if (userMedia.length >= MAX_MEDIA_ITEMS) {
          return sendJson(res, 422, {
            error: "MEDIA_LIMIT",
            message: `Quy tắc nghiệp vụ: Mỗi tài khoản chỉ được lưu tối đa ${MAX_MEDIA_ITEMS} ảnh.`
          });
        }

        const item = {
          id: `med_${crypto.randomUUID().slice(0, 8)}`,
          userId,
          fileName,
          mimeType,
          sizeBytes,
          url: `/media/${userId}/${fileName}`,
          createdAt: new Date().toISOString()
        };
        db.media.push(item);
        await saveDb(db);
        return sendJson(res, 201, { media: item });
      }

      const deleteMediaMatch = pathname.match(/^\/v1\/me\/media\/([^/]+)$/);
      if (method === "DELETE" && deleteMediaMatch) {
        const mediaId = decodeURIComponent(deleteMediaMatch[1]);
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });

        const idx = db.media.findIndex((m) => m.id === mediaId && m.userId === userId);
        if (idx < 0) {
          return sendJson(res, 404, { error: "MEDIA_NOT_FOUND", message: "Không tìm thấy ảnh cần xóa." });
        }
        const [removed] = db.media.splice(idx, 1);
        await saveDb(db);
        return sendJson(res, 200, { deleted: true, media: removed });
      }

      // === 4. PREFERENCES (THIẾT LẬP BỘ LỌC TÌM KIẾM) ===
      if (method === "GET" && pathname === "/v1/me/preferences") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });
        const pref = db.preferences.find((pr) => pr.userId === userId) || {
          userId,
          minAge: 18,
          maxAge: 60,
          minHeightCm: 140,
          maxHeightCm: 210,
          maxDistanceKm: 50,
          interestedIn: "all"
        };
        return sendJson(res, 200, { preferences: pref });
      }

      if (method === "PATCH" && pathname === "/v1/me/preferences") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });

        const body = await readBody(req);
        const minAge = body.minAge !== undefined ? Number(body.minAge) : 18;
        const maxAge = body.maxAge !== undefined ? Number(body.maxAge) : 60;
        const minHeightCm = body.minHeightCm !== undefined ? Number(body.minHeightCm) : 140;
        const maxHeightCm = body.maxHeightCm !== undefined ? Number(body.maxHeightCm) : 210;
        const maxDistanceKm = body.maxDistanceKm !== undefined ? Number(body.maxDistanceKm) : 50;
        const interestedIn = typeof body.interestedIn === "string" ? body.interestedIn.trim() : "all";

        if (!Number.isFinite(minAge) || !Number.isFinite(maxAge) || minAge < 18 || minAge > maxAge) {
          return sendJson(res, 422, {
            error: "AGE_RANGE_INVALID",
            message: "Quy tắc nghiệp vụ: minAge phải >= 18 và không được lớn hơn maxAge."
          });
        }
        if (
          !Number.isFinite(minHeightCm) ||
          !Number.isFinite(maxHeightCm) ||
          minHeightCm < 100 ||
          minHeightCm > maxHeightCm
        ) {
          return sendJson(res, 422, {
            error: "HEIGHT_RANGE_INVALID",
            message: "Quy tắc nghiệp vụ: minHeightCm không được lớn hơn maxHeightCm."
          });
        }

        const nextPref = {
          userId,
          minAge,
          maxAge,
          minHeightCm,
          maxHeightCm,
          maxDistanceKm: Number.isFinite(maxDistanceKm) && maxDistanceKm > 0 ? maxDistanceKm : 50,
          interestedIn,
          updatedAt: new Date().toISOString()
        };
        const idx = db.preferences.findIndex((pr) => pr.userId === userId);
        if (idx >= 0) db.preferences[idx] = nextPref;
        else db.preferences.push(nextPref);
        await saveDb(db);
        return sendJson(res, 200, { preferences: nextPref });
      }

      // === 5. LOCATION (CHIA SẺ & CẬP NHẬT VỊ TRÍ CÓ CONSENT) ===
      if (method === "PUT" && pathname === "/v1/me/location") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });

        const body = await readBody(req);
        const consent = Boolean(body.consent);
        const latitude = Number(body.latitude);
        const longitude = Number(body.longitude);

        if (!consent) {
          const idx = db.locations.findIndex((l) => l.userId === userId);
          if (idx >= 0) db.locations.splice(idx, 1);
          await saveDb(db);
          return sendJson(res, 200, { location: { userId, consent: false, updatedAt: new Date().toISOString() } });
        }

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          return sendJson(res, 400, {
            error: "INVALID_LOCATION",
            message: "Tọa độ latitude/longitude không hợp lệ."
          });
        }

        const nextLoc = {
          userId,
          consent: true,
          latitude,
          longitude,
          cityLabel: typeof body.cityLabel === "string" && body.cityLabel.trim() ? body.cityLabel.trim() : "Hà Nội",
          updatedAt: new Date().toISOString()
        };
        const idx = db.locations.findIndex((l) => l.userId === userId);
        if (idx >= 0) db.locations[idx] = nextLoc;
        else db.locations.push(nextLoc);
        await saveDb(db);
        return sendJson(res, 200, { location: nextLoc });
      }

      // === NỘI BỘ CHO MATCHING-SERVICE (DISCOVERY + SAGA MATCH-STATS) ===
      if (method === "GET" && pathname === "/v1/internal/candidates") {
        const db = await loadDb();
        const requesterId = reqUrl.searchParams.get("userId") || "";
        const myProfile = db.profiles.find((p) => p.userId === requesterId);
        if (!myProfile) {
          return sendJson(res, 400, {
            error: "PROFILE_INCOMPLETE",
            message: "Bạn phải hoàn thiện hồ sơ trước khi khám phá người khác."
          });
        }
        const pref = db.preferences.find((pr) => pr.userId === requesterId) || {
          minAge: 18,
          maxAge: 100,
          minHeightCm: 100,
          maxHeightCm: 250,
          interestedIn: "all"
        };

        // Không trả tọa độ GPS gốc của đối phương (chỉ trả cityLabel nếu có consent)
        const candidates = db.profiles
          .filter((p) => {
            if (p.userId === requesterId || p.age < 18) return false;
            if (p.age < pref.minAge || p.age > pref.maxAge) return false;
            if (p.heightCm && (p.heightCm < pref.minHeightCm || p.heightCm > pref.maxHeightCm)) return false;
            if (pref.interestedIn && pref.interestedIn !== "all" && p.gender !== pref.interestedIn) return false;
            return true;
          })
          .map((p) => {
            const loc = db.locations.find((l) => l.userId === p.userId && l.consent);
            const photos = db.media.filter((m) => m.userId === p.userId).map((m) => m.url);
            return {
              ...p,
              photos,
              areaLabel: loc ? loc.cityLabel : null
            };
          });

        return sendJson(res, 200, { candidates, count: candidates.length });
      }

      if (method === "POST" && pathname === "/v1/profiles/match-stats") {
        const simulateFail = req.headers["x-simulate-stats-error"] || process.env.SIMULATE_STATS_ERROR || "";
        if (simulateFail === "422") {
          return sendJson(res, 422, {
            error: "STATS_POLICY_REJECTED",
            message: "Giả lập lỗi nghiệp vụ khi đồng bộ thống kê match."
          });
        }
        if (simulateFail === "503") {
          return sendJson(res, 503, {
            error: "STATS_UNAVAILABLE",
            message: "Giả lập lỗi hạ tầng khi đồng bộ thống kê match."
          });
        }

        const body = await readBody(req);
        const userIds = Array.isArray(body.userIds) ? body.userIds : [];
        if (userIds.length !== 2) {
          return sendJson(res, 400, {
            error: "VALIDATION_ERROR",
            message: "Cần đúng 2 userIds để cập nhật thống kê match."
          });
        }

        const db = await loadDb();
        const now = new Date().toISOString();
        for (const uid of userIds) {
          const p = db.profiles.find((item) => item.userId === uid);
          if (!p) {
            return sendJson(res, 404, {
              error: "PROFILE_NOT_FOUND",
              message: `Không tìm thấy hồ sơ cho user ${uid}.`
            });
          }
          p.matchCount = (p.matchCount || 0) + 1;
          p.lastMatchedAt = now;
          p.updatedAt = now;
        }
        await saveDb(db);

        return sendJson(res, 200, { updated: true, userIds, updatedAt: now });
      }

      const profileMatch = pathname.match(/^\/v1\/profiles\/([^/]+)$/);
      if (method === "GET" && profileMatch) {
        const targetId = decodeURIComponent(profileMatch[1]);
        const db = await loadDb();
        const profile = db.profiles.find((p) => p.userId === targetId);
        if (!profile) {
          return sendJson(res, 404, {
            error: "PROFILE_NOT_FOUND",
            message: `Không tìm thấy hồ sơ ${targetId}.`
          });
        }
        const loc = db.locations.find((l) => l.userId === targetId && l.consent);
        const photos = db.media.filter((m) => m.userId === targetId).map((m) => m.url);
        return sendJson(res, 200, {
          profile: { ...profile, photos, areaLabel: loc ? loc.cityLabel : null }
        });
      }

      return sendJson(res, 404, { error: "NOT_FOUND", message: `Route ${method} ${pathname} không tồn tại.` });
    } catch (err) {
      if (err && typeof err === "object" && "status" in err) {
        return sendJson(res, err.status, { error: err.code || "BAD_REQUEST", message: err.message });
      }
      return sendJson(res, 500, { error: "INTERNAL_ERROR", message: "Lỗi hệ thống profile-service." });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("server.mjs")) {
  const server = createProfileServer();
  server.listen(PORT, HOST, () => {
    console.log(`[profile-service] listening on http://${HOST}:${PORT}`);
  });
}
//...