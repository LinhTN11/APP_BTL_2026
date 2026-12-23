import http from "node:http";
import crypto from "node:crypto";
import { loadDb, saveDb } from "./store.mjs";
import { callServiceJson, getAllCircuitStates, ServiceCallError } from "./http-client.mjs";

const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.HOST || "0.0.0.0";

function getProfileServiceUrl() {
  return process.env.PROFILE_SERVICE_URL || "http://localhost:3001";
}

function getChatServiceUrl() {
  return process.env.CHAT_SERVICE_URL || "http://localhost:3003";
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

function getUserId(req) {
  const uid = req.headers["x-user-id"];
  return typeof uid === "string" && uid.trim() ? uid.trim() : null;
}

function isBlockedBetween(db, userA, userB) {
  return db.blocks.some(
    (b) => (b.blockerId === userA && b.blockedId === userB) || (b.blockerId === userB && b.blockedId === userA)
  );
}

function makePairId(a, b) {
  return [a, b].sort().join("__");
}

export function createMatchingServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;
    const method = req.method || "GET";

    try {
      if (method === "GET" && pathname === "/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "matching-service",
          modules: ["discovery", "matching", "safety"],
          upstreams: {
            profileServiceUrl: getProfileServiceUrl(),
            chatServiceUrl: getChatServiceUrl()
          },
          circuitBreakers: getAllCircuitStates(),
          timestamp: new Date().toISOString()
        });
      }

      const userId = getUserId(req);
      if (!userId) {
        return sendJson(res, 401, {
          error: "UNAUTHORIZED",
          message: "Thiếu thông tin xác thực x-user-id (phải đi qua API Gateway)."
        });
      }

      // === 1. DISCOVERY (KHÁM PHÁ HỒ SƠ PHÙ HỢP) ===
      if (method === "GET" && pathname === "/v1/discovery") {
        const db = await loadDb();
        const profileRes = await callServiceJson(
          `${getProfileServiceUrl()}/v1/internal/candidates?userId=${encodeURIComponent(userId)}`,
          { serviceKey: "profile-service" }
        );
        const rawCandidates = profileRes.data?.candidates || [];
        const swipedIds = new Set(db.swipes.filter((s) => s.fromUserId === userId).map((s) => s.toUserId));

        // Loại trừ người đã Block (hai chiều) và người đã Swipe
        const candidates = rawCandidates.filter(
          (c) => !isBlockedBetween(db, userId, c.userId) && !swipedIds.has(c.userId)
        );
        return sendJson(res, 200, { candidates, count: candidates.length });
      }

      // === 2. MATCHING — LUỒNG NHIỀU BƯỚC SAGA QUA 3 SERVICE: POST /v1/swipes ===
      if (method === "POST" && pathname === "/v1/swipes") {
        const body = await readBody(req);
        const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
        const action = body.action === "like" || body.action === "pass" ? body.action : "";

        if (!targetUserId || !action) {
          return sendJson(res, 400, {
            error: "VALIDATION_ERROR",
            message: "Cần targetUserId và action ('like' hoặc 'pass')."
          });
        }
        if (targetUserId === userId) {
          return sendJson(res, 400, {
            error: "SELF_SWIPE",
            message: "Quy tắc nghiệp vụ: Không thể tự Like hoặc Pass chính mình."
          });
        }

        const db = await loadDb();
        if (isBlockedBetween(db, userId, targetUserId)) {
          return sendJson(res, 409, {
            error: "INTERACTION_BLOCKED",
            message: "Hai người dùng đang chặn nhau, không thể tương tác."
          });
        }

        // Bước 1: Kiểm tra đối phương tồn tại bên profile-service
        await callServiceJson(
          `${getProfileServiceUrl()}/v1/profiles/${encodeURIComponent(targetUserId)}`,
          { serviceKey: "profile-service" }
        );

        // Bước 2: Lưu Swipe tại matching-service
        const now = new Date().toISOString();
        const existingSwipeIdx = db.swipes.findIndex(
          (s) => s.fromUserId === userId && s.toUserId === targetUserId
        );
        const previousSwipe = existingSwipeIdx >= 0 ? { ...db.swipes[existingSwipeIdx] } : null;
        const newSwipe = {
          id: previousSwipe?.id || `swp_${crypto.randomUUID().slice(0, 8)}`,
          fromUserId: userId,
          toUserId: targetUserId,
          action,
          createdAt: now
        };
        if (existingSwipeIdx >= 0) db.swipes[existingSwipeIdx] = newSwipe;
        else db.swipes.push(newSwipe);

        const reciprocalLike =
          action === "like" &&
          db.swipes.some((s) => s.fromUserId === targetUserId && s.toUserId === userId && s.action === "like");

        if (!reciprocalLike) {
          await saveDb(db);
          return sendJson(res, 201, { swipe: newSwipe, matched: false });
        }

        const pairId = makePairId(userId, targetUserId);
        const existingMatch = db.matches.find((m) => m.pairId === pairId && m.status !== "UNMATCHED");
        if (existingMatch) {
          await saveDb(db);
          return sendJson(res, 200, {
            swipe: newSwipe,
            matched: true,
            match: existingMatch,
            sagaStatus: "ALREADY_MATCHED"
          });
        }

        const matchId = `mch_${crypto.randomUUID().slice(0, 8)}`;
        const sagaId = `saga_${crypto.randomUUID().slice(0, 8)}`;
        const newMatch = {
          id: matchId,
          pairId,
          userA: userId,
          userB: targetUserId,
          status: "CREATING",
          createdAt: now,
          updatedAt: now
        };
        db.matches.push(newMatch);
        await saveDb(db);

        const forwardHeaders = {};
        if (req.headers["x-simulate-stats-error"]) {
          forwardHeaders["x-simulate-stats-error"] = String(req.headers["x-simulate-stats-error"]);
        }
        if (req.headers["x-simulate-delay-ms"]) {
          forwardHeaders["x-simulate-delay-ms"] = String(req.headers["x-simulate-delay-ms"]);
        }

        // Bước 3A: Đồng bộ thống kê Match sang profile-service
        let statsRetryCount = 0;
        try {
          const statsRes = await callServiceJson(`${getProfileServiceUrl()}/v1/profiles/match-stats`, {
            serviceKey: "profile-service",
            method: "POST",
            headers: forwardHeaders,
            body: { userIds: [userId, targetUserId] }
          });
          statsRetryCount = statsRes.retryCount;

          // Bước 3B: Khởi tạo phòng Chat bên chat-service
          await callServiceJson(`${getChatServiceUrl()}/v1/internal/rooms`, {
            serviceKey: "chat-service",
            method: "POST",
            body: { matchId, participants: [userId, targetUserId] }
          });

          newMatch.status = "ACTIVE";
          newMatch.updatedAt = new Date().toISOString();
          db.sagas.push({
            id: sagaId,
            matchId,
            flow: "CREATE_MATCH",
            status: "COMPLETED",
            retryCount: statsRetryCount,
            updatedAt: newMatch.updatedAt
          });
          await saveDb(db);

          return sendJson(res, 201, {
            swipe: newSwipe,
            matched: true,
            match: newMatch,
            sagaId,
            sagaStatus: "COMPLETED",
            retryCount: statsRetryCount
          });
        } catch (err) {
          // Timeout (504): không rõ downstream đã ghi xong chưa -> đặt PENDING
          if (err instanceof ServiceCallError && err.isTimeout) {
            newMatch.status = "PENDING";
            newMatch.updatedAt = new Date().toISOString();
            db.sagas.push({
              id: sagaId,
              matchId,
              flow: "CREATE_MATCH",
              status: "PENDING",
              reason: err.message,
              retryCount: err.retryCount,
              updatedAt: newMatch.updatedAt
            });
            await saveDb(db);

            return sendJson(res, 202, {
              swipe: newSwipe,
              matched: true,
              match: newMatch,
              sagaId,
              sagaStatus: "PENDING",
              retryCount: err.retryCount,
              message: "Quá thời gian đồng bộ liên service; Match giữ ở trạng thái PENDING để đối soát."
            });
          }

          // Biết chắc thất bại (4xx hoặc 503): Hoàn tác theo thứ tự ngược
          const matchIdx = db.matches.findIndex((m) => m.id === matchId);
          if (matchIdx >= 0) db.matches.splice(matchIdx, 1);
          if (previousSwipe) {
            const idx = db.swipes.findIndex((s) => s.id === previousSwipe.id);
            if (idx >= 0) db.swipes[idx] = previousSwipe;
          } else {
            const idx = db.swipes.findIndex((s) => s.id === newSwipe.id);
            if (idx >= 0) db.swipes.splice(idx, 1);
          }

          db.sagas.push({
            id: sagaId,
            matchId,
            flow: "CREATE_MATCH",
            status: "ROLLED_BACK",
            compensatedSteps: ["delete_match", "revert_swipe"],
            reason: err?.message || "Lỗi đồng bộ bước 3",
            retryCount: err?.retryCount || 0,
            updatedAt: new Date().toISOString()
          });
          await saveDb(db);

          const status = err instanceof ServiceCallError ? err.status : 503;
          return sendJson(res, status, {
            error: err?.code || "SAGA_ROLLED_BACK",
            message: err?.message || "Đồng bộ thất bại, đã hoàn tác theo thứ tự ngược.",
            sagaId,
            sagaStatus: "ROLLED_BACK",
            compensatedSteps: ["delete_match", "revert_swipe"],
            retryCount: err?.retryCount || 0
          });
        }
      }

      if (method === "GET" && pathname === "/v1/matches") {
        const db = await loadDb();
        const matches = db.matches.filter(
          (m) => (m.userA === userId || m.userB === userId) && m.status !== "UNMATCHED"
        );
        return sendJson(res, 200, { matches, count: matches.length });
      }

      // === 3. SAFETY: UNMATCH, BLOCK (XUYÊN DỊCH VỤ TỚI CHAT-SERVICE) & REPORT ===
      const unmatchRoute = pathname.match(/^\/v1\/matches\/([^/]+)\/unmatch$/);
      if (method === "POST" && unmatchRoute) {
        const matchId = decodeURIComponent(unmatchRoute[1]);
        const db = await loadDb();
        const match = db.matches.find((m) => m.id === matchId);
        if (!match) {
          return sendJson(res, 404, { error: "MATCH_NOT_FOUND", message: "Không tìm thấy Match." });
        }
        if (match.userA !== userId && match.userB !== userId) {
          return sendJson(res, 403, { error: "NOT_IN_MATCH", message: "Bạn không thuộc Match này." });
        }

        match.status = "UNMATCHED";
        match.updatedAt = new Date().toISOString();

        // Thu hồi quyền phòng chat bên chat-service
        let chatRevokeStatus = "REVOKED";
        try {
          await callServiceJson(`${getChatServiceUrl()}/v1/internal/rooms/${encodeURIComponent(matchId)}/revoke`, {
            serviceKey: "chat-service",
            method: "POST",
            body: { reason: "UNMATCHED" }
          });
        } catch {
          chatRevokeStatus = "PENDING_REVOKE";
          match.revokeStatus = "PENDING_REVOKE";
        }
        await saveDb(db);
        return sendJson(res, chatRevokeStatus === "REVOKED" ? 200 : 202, { match, chatRevokeStatus });
      }

      if (method === "POST" && pathname === "/v1/safety/blocks") {
        const body = await readBody(req);
        const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
        const reason = typeof body.reason === "string" ? body.reason.trim() : "";
        if (!targetUserId) {
          return sendJson(res, 400, { error: "VALIDATION_ERROR", message: "Thiếu targetUserId." });
        }
        if (targetUserId === userId) {
          return sendJson(res, 400, { error: "SELF_BLOCK", message: "Không thể tự chặn chính mình." });
        }

        const db = await loadDb();
        const exists = db.blocks.find((b) => b.blockerId === userId && b.blockedId === targetUserId);
        if (!exists) {
          db.blocks.push({
            id: `blk_${crypto.randomUUID().slice(0, 8)}`,
            blockerId: userId,
            blockedId: targetUserId,
            reason,
            createdAt: new Date().toISOString()
          });
        }

        const affectedMatches = db.matches.filter(
          (m) =>
            ((m.userA === userId && m.userB === targetUserId) || (m.userA === targetUserId && m.userB === userId)) &&
            m.status !== "UNMATCHED"
        );

        let revokeStatus = "REVOKED";
        let lastRetryCount = 0;
        for (const m of affectedMatches) {
          m.status = "UNMATCHED";
          m.updatedAt = new Date().toISOString();
          try {
            await callServiceJson(`${getChatServiceUrl()}/v1/internal/rooms/${encodeURIComponent(m.id)}/revoke`, {
              serviceKey: "chat-service",
              method: "POST",
              body: { reason: "BLOCKED" }
            });
          } catch (err) {
            revokeStatus = "PENDING_REVOKE";
            m.revokeStatus = "PENDING_REVOKE";
            lastRetryCount = err?.retryCount || 0;
            db.sagas.push({
              id: `saga_${crypto.randomUUID().slice(0, 8)}`,
              matchId: m.id,
              flow: "BLOCK_REVOKE_CHAT",
              status: "PENDING_REVOKE",
              reason: err?.message || "chat-service không khả dụng khi thu hồi phòng chat",
              retryCount: lastRetryCount,
              updatedAt: new Date().toISOString()
            });
          }
        }
        await saveDb(db);

        return sendJson(res, revokeStatus === "REVOKED" ? 201 : 202, {
          blocked: true,
          targetUserId,
          revokedMatches: affectedMatches.length,
          chatRevokeStatus: revokeStatus,
          retryCount: lastRetryCount
        });
      }

      if (method === "POST" && pathname === "/v1/safety/reports") {
        const body = await readBody(req);
        const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
        const reason = typeof body.reason === "string" ? body.reason.trim() : "";
        if (!targetUserId || reason.length < 3) {
          return sendJson(res, 400, {
            error: "VALIDATION_ERROR",
            message: "Cần targetUserId và reason (>= 3 ký tự)."
          });
        }
        if (targetUserId === userId) {
          return sendJson(res, 400, { error: "SELF_REPORT", message: "Không thể tự báo cáo chính mình." });
        }

        const db = await loadDb();
        const report = {
          id: `rpt_${crypto.randomUUID().slice(0, 8)}`,
          reporterId: userId,
          targetUserId,
          reason,
          status: "OPEN",
          createdAt: new Date().toISOString()
        };
        db.reports.push(report);
        await saveDb(db);
        return sendJson(res, 201, { report });
      }

      return sendJson(res, 404, { error: "NOT_FOUND", message: `Route ${method} ${pathname} không tồn tại.` });
    } catch (err) {
      if (err instanceof ServiceCallError) {
        return sendJson(res, err.status, {
          error: err.code,
          message: err.message,
          service: err.serviceKey,
          circuitState: err.circuitState,
          retryCount: err.retryCount
        });
      }
      if (err && typeof err === "object" && "status" in err) {
        return sendJson(res, err.status, { error: err.code || "BAD_REQUEST", message: err.message });
      }
      return sendJson(res, 500, { error: "INTERNAL_ERROR", message: "Lỗi hệ thống matching-service." });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("server.mjs")) {
  const server = createMatchingServer();
  server.listen(PORT, HOST, () => {
    console.log(`[matching-service] listening on http://${HOST}:${PORT}`);
  });
}
