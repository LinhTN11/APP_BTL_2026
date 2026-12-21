import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 120);

const rateCounters = new Map();

function getProfileUrl() {
  return process.env.PROFILE_SERVICE_URL || "http://localhost:3001";
}

function getInteractionUrl() {
  return process.env.INTERACTION_SERVICE_URL || "http://localhost:3002";
}

function getTimeoutMs() {
  return Number(process.env.GATEWAY_TIMEOUT_MS || 5000);
}

function getJwtSecret() {
  return process.env.JWT_SECRET || "gap-dev-jwt-secret-key";
}

function verifyJwtLocal(token) {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, status: 401, payload: { error: "INVALID_JWT", message: "JWT không đúng định dạng." } };
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`${headerB64}.${payloadB64}`)
    .digest("base64url");

  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, status: 401, payload: { error: "INVALID_JWT_SIGNATURE", message: "Chữ ký JWT không hợp lệ." } };
  }

  try {
    const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!claims.sub || (typeof claims.exp === "number" && claims.exp < nowSec)) {
      return { ok: false, status: 401, payload: { error: "JWT_EXPIRED", message: "JWT đã hết hạn hoặc thiếu sub." } };
    }
    return { ok: true, userId: String(claims.sub) };
  } catch {
    return { ok: false, status: 401, payload: { error: "INVALID_JWT_PAYLOAD", message: "Payload JWT không hợp lệ." } };
  }
}

function sendJson(res, status, data, requestId) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Request-Id,X-Simulate-Stats-Error,X-Simulate-Delay-Ms",
    "X-Content-Type-Options": "nosniff",
    "X-Request-Id": requestId
  });
  res.end(JSON.stringify(data));
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateCounters.get(ip);
  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateCounters.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_LIMIT_MAX;
}

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function resolveRouteTarget(pathname) {
  if (pathname.startsWith("/v1/auth/") || pathname.startsWith("/v1/profiles")) {
    return { serviceName: "profile-service", baseUrl: getProfileUrl(), requireAuth: pathname !== "/v1/auth/session" };
  }
  if (
    pathname.startsWith("/v1/swipes") ||
    pathname.startsWith("/v1/matches") ||
    pathname.startsWith("/v1/chats") ||
    pathname.startsWith("/v1/safety")
  ) {
    return { serviceName: "interaction-service", baseUrl: getInteractionUrl(), requireAuth: true };
  }
  return null;
}

async function verifyToken(token, requestId) {
  try {
    const res = await fetch(`${getProfileUrl()}/v1/auth/introspect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Request-Id": requestId
      },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(getTimeoutMs())
    });
    const payload = await res.json().catch(() => ({}));
    if (res.status === 401) {
      return { ok: false, status: 401, payload };
    }
    if (!res.ok) {
      return { ok: false, status: 503, payload: { error: "AUTH_SERVICE_UNAVAILABLE", message: "Không xác thực được token." } };
    }
    return { ok: true, userId: payload.userId };
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    return {
      ok: false,
      status: isTimeout ? 504 : 503,
      payload: {
        error: isTimeout ? "AUTH_SERVICE_TIMEOUT" : "AUTH_SERVICE_UNAVAILABLE",
        message: isTimeout ? "profile-service phản hồi quá chậm khi xác thực." : "profile-service không khả dụng."
      }
    };
  }
}

async function pingHealth(url) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1500) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 503, data: null };
  }
}

export function createGatewayServer() {
  return http.createServer(async (req, res) => {
    const requestId = String(req.headers["x-request-id"] || `gw_${crypto.randomUUID().slice(0, 8)}`);
    const method = req.method || "GET";
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;

    if (method === "OPTIONS") {
      return sendJson(res, 204, {}, requestId);
    }

    const clientIp = req.socket.remoteAddress || "unknown";
    if (!checkRateLimit(clientIp)) {
      return sendJson(res, 429, { error: "TOO_MANY_REQUESTS", message: "Vượt quá giới hạn truy cập." }, requestId);
    }

    if (method === "GET" && pathname === "/health") {
      const [profile, interaction] = await Promise.all([
        pingHealth(getProfileUrl()),
        pingHealth(getInteractionUrl())
      ]);
      const allOk = profile.ok && interaction.ok;
      return sendJson(
        res,
        allOk ? 200 : 503,
        {
          status: allOk ? "ok" : "degraded",
          service: "api-gateway",
          upstreams: {
            "profile-service": profile.ok ? "up" : "down",
            "interaction-service": interaction.ok ? "up" : "down"
          },
          timestamp: new Date().toISOString()
        },
        requestId
      );
    }

    // Chặn gọi trực tiếp endpoint nội bộ từ ngoài Gateway
    if (pathname === "/v1/auth/introspect" || pathname === "/v1/profiles/match-stats") {
      return sendJson(res, 403, { error: "FORBIDDEN_INTERNAL_ROUTE", message: "Endpoint nội bộ chỉ dành cho giao tiếp liên service." }, requestId);
    }

    const target = resolveRouteTarget(pathname);
    if (!target) {
      return sendJson(res, 404, { error: "NOT_FOUND", message: `Gateway không có route ${method} ${pathname}.` }, requestId);
    }

    // Chính sách xác thực JWT tập trung tại Gateway
    let authenticatedUserId = null;
    if (target.requireAuth) {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!token) {
        return sendJson(res, 401, { error: "UNAUTHORIZED", message: "Thiếu Bearer token." }, requestId);
      }
      const authResult = verifyJwtLocal(token);
      if (!authResult.ok) {
        return sendJson(res, authResult.status, authResult.payload, requestId);
      }
      authenticatedUserId = authResult.userId;
    }

    // Định tuyến request sang service đích
    try {
      const rawBody = method === "GET" || method === "HEAD" ? undefined : await readRawBody(req);
      const forwardHeaders = {
        "x-request-id": requestId
      };
      if (req.headers["content-type"]) forwardHeaders["content-type"] = String(req.headers["content-type"]);
      if (req.headers["authorization"]) forwardHeaders["authorization"] = String(req.headers["authorization"]);
      if (authenticatedUserId) forwardHeaders["x-user-id"] = authenticatedUserId;
      if (req.headers["x-simulate-stats-error"]) forwardHeaders["x-simulate-stats-error"] = String(req.headers["x-simulate-stats-error"]);
      if (req.headers["x-simulate-delay-ms"]) forwardHeaders["x-simulate-delay-ms"] = String(req.headers["x-simulate-delay-ms"]);

      const upstreamRes = await fetch(`${target.baseUrl}${pathname}${reqUrl.search}`, {
        method,
        headers: forwardHeaders,
        body: rawBody && rawBody.length > 0 ? rawBody : undefined,
        signal: AbortSignal.timeout(getTimeoutMs())
      });

      const responseText = await upstreamRes.text();
      res.writeHead(upstreamRes.status, {
        "Content-Type": upstreamRes.headers.get("content-type") || "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "X-Content-Type-Options": "nosniff",
        "X-Request-Id": requestId,
        "X-Routed-Service": target.serviceName
      });
      res.end(responseText);
    } catch (err) {
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      return sendJson(
        res,
        isTimeout ? 504 : 503,
        {
          error: isTimeout ? "GATEWAY_TIMEOUT" : "SERVICE_UNAVAILABLE",
          service: target.serviceName,
          message: isTimeout
            ? `${target.serviceName} không phản hồi kịp trong ${getTimeoutMs()}ms.`
            : `${target.serviceName} hiện không khả dụng.`
        },
        requestId
      );
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("server.mjs")) {
  const server = createGatewayServer();
  server.listen(PORT, HOST, () => {
    console.log(`[api-gateway] listening on http://${HOST}:${PORT}`);
  });
}
