import http from "node:http";
import crypto from "node:crypto";
import { loadDb, saveDb } from "./store.mjs";

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "0.0.0.0";
const JWT_TTL_SECONDS = Number(process.env.JWT_TTL_SECONDS || 86400);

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
          delayMs: Number(process.env.SIMULATE_DELAY_MS || 0),
          timestamp: new Date().toISOString()
        });
      }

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
          return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Session không hợp lệ hoặc đã hết hạn." });
        }
        return sendJson(res, 200, { active: true, userId: session.userId });
      }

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
        return sendJson(res, 200, { profile });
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

      if (method === "GET" && pathname === "/v1/profiles/discover") {
        const db = await loadDb();
        const userId = getUserIdFromHeaders(req, db);
        if (!userId) {
          return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Cần đăng nhập." });
        }
        const myProfile = db.profiles.find((p) => p.userId === userId);
        if (!myProfile) {
          return sendJson(res, 400, {
            error: "PROFILE_INCOMPLETE",
            message: "Bạn phải hoàn thiện hồ sơ trước khi khám phá người khác."
          });
        }

        const candidates = db.profiles.filter((p) => p.userId !== userId && p.age >= 18);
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
        return sendJson(res, 200, { profile });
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
