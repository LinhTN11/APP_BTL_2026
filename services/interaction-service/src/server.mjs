import http from "node:http";
import crypto from "node:crypto";
import { loadDb, saveDb } from "./store.mjs";
import { callServiceJson, getCircuitState, ServiceCallError } from "./http-client.mjs";

const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.HOST || "0.0.0.0";

function getProfileServiceUrl() {
  return process.env.PROFILE_SERVICE_URL || "http://localhost:3001";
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

export function createInteractionServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;
    const method = req.method || "GET";

    try {
      if (method === "GET" && pathname === "/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "interaction-service",
          profileServiceUrl: getProfileServiceUrl(),
          circuitBreaker: getCircuitState(),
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

      // Luồng nhiều bước (Saga): POST /v1/swipes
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

        const profileUrl = getProfileServiceUrl();

        // Bước 1: Kiểm tra target user tồn tại bên profile-service
        await callServiceJson(`${profileUrl}/v1/profiles/${encodeURIComponent(targetUserId)}`);

        // Bước 2: Lưu swipe tại interaction-service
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

        if (existingSwipeIdx >= 0) {
          db.swipes[existingSwipeIdx] = newSwipe;
        } else {
          db.swipes.push(newSwipe);
        }

        const reciprocalLike =
          action === "like" &&
          db.swipes.some((s) => s.fromUserId === targetUserId && s.toUserId === userId && s.action === "like");

        if (!reciprocalLike) {
          await saveDb(db);
          return sendJson(res, 201, {
            swipe: newSwipe,
            matched: false
          });
        }

        // Kiểm tra xem đã có match chưa
        const existingMatch = db.matches.find(
          (m) =>
            ((m.userA === userId && m.userB === targetUserId) || (m.userA === targetUserId && m.userB === userId)) &&
            m.status !== "UNMATCHED" &&
            m.status !== "ROLLED_BACK"
        );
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
          userA: userId,
          userB: targetUserId,
          status: "CREATING",
          createdAt: now,
          updatedAt: now
        };
        db.matches.push(newMatch);
        await saveDb(db);

        // Bước 3: Gọi profile-service cập nhật match-stats (có thể truyền header mô phỏng lỗi)
        const forwardHeaders = {};
        if (req.headers["x-simulate-stats-error"]) {
          forwardHeaders["x-simulate-stats-error"] = String(req.headers["x-simulate-stats-error"]);
        }
        if (req.headers["x-simulate-delay-ms"]) {
          forwardHeaders["x-simulate-delay-ms"] = String(req.headers["x-simulate-delay-ms"]);
        }

        try {
          const statsRes = await callServiceJson(`${profileUrl}/v1/profiles/match-stats`, {
            method: "POST",
            headers: forwardHeaders,
            body: { userIds: [userId, targetUserId] }
          });

          newMatch.status = "ACTIVE";
          newMatch.updatedAt = new Date().toISOString();
          db.sagas.push({
            id: sagaId,
            matchId,
            status: "COMPLETED",
            retryCount: statsRes.retryCount,
            updatedAt: newMatch.updatedAt
          });
          await saveDb(db);

          return sendJson(res, 201, {
            swipe: newSwipe,
            matched: true,
            match: newMatch,
            sagaId,
            sagaStatus: "COMPLETED",
            retryCount: statsRes.retryCount
          });
        } catch (err) {
          // Nếu timeout (504): không biết profile-service đã cập nhật xong chưa -> đặt PENDING
          if (err instanceof ServiceCallError && err.isTimeout) {
            newMatch.status = "PENDING";
            newMatch.updatedAt = new Date().toISOString();
            db.sagas.push({
              id: sagaId,
              matchId,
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
              message: "Quá thời gian đồng bộ profile-service; Match được giữ ở trạng thái PENDING để đối soát."
            });
          }

          // Nếu biết chắc thất bại (4xx hoặc 503): Hoàn tác theo thứ tự ngược (xóa Match -> khôi phục Swipe)
          const matchIdx = db.matches.findIndex((m) => m.id === matchId);
          if (matchIdx >= 0) {
            db.matches.splice(matchIdx, 1);
          }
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
        await saveDb(db);
        return sendJson(res, 200, { match });
      }

      const chatRoute = pathname.match(/^\/v1\/chats\/([^/]+)\/messages$/);
      if (chatRoute) {
        const matchId = decodeURIComponent(chatRoute[1]);
        const db = await loadDb();
        const match = db.matches.find((m) => m.id === matchId);
        if (!match) {
          return sendJson(res, 404, { error: "MATCH_NOT_FOUND", message: "Không tìm thấy hội thoại." });
        }
        if (match.userA !== userId && match.userB !== userId) {
          return sendJson(res, 403, {
            error: "NOT_IN_MATCH",
            message: "Quy tắc nghiệp vụ: Chỉ thành viên trong Match mới được truy cập hội thoại."
          });
        }
        if (match.status === "UNMATCHED" || isBlockedBetween(db, match.userA, match.userB)) {
          return sendJson(res, 409, {
            error: "INTERACTION_BLOCKED",
            message: "Hội thoại đã bị khóa do Unmatch hoặc Block."
          });
        }

        if (method === "GET") {
          const messages = db.messages.filter((msg) => msg.matchId === matchId);
          return sendJson(res, 200, { matchId, messages });
        }

        if (method === "POST") {
          const body = await readBody(req);
          const content = typeof body.content === "string" ? body.content.trim() : "";
          if (!content) {
            return sendJson(res, 400, { error: "EMPTY_MESSAGE", message: "Nội dung tin nhắn không được rỗng." });
          }
          const msg = {
            id: `msg_${crypto.randomUUID().slice(0, 8)}`,
            matchId,
            senderId: userId,
            content,
            createdAt: new Date().toISOString()
          };
          db.messages.push(msg);
          await saveDb(db);
          return sendJson(res, 201, { message: msg });
        }
      }

      if (method === "POST" && pathname === "/v1/safety/blocks") {
        const body = await readBody(req);
        const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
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
            createdAt: new Date().toISOString()
          });
        }
        for (const m of db.matches) {
          if (
            (m.userA === userId && m.userB === targetUserId) ||
            (m.userA === targetUserId && m.userB === userId)
          ) {
            m.status = "UNMATCHED";
            m.updatedAt = new Date().toISOString();
          }
        }
        await saveDb(db);
        return sendJson(res, 201, { blocked: true, targetUserId });
      }

      return sendJson(res, 404, { error: "NOT_FOUND", message: `Route ${method} ${pathname} không tồn tại.` });
    } catch (err) {
      if (err instanceof ServiceCallError) {
        return sendJson(res, err.status, {
          error: err.code,
          message: err.message,
          retryCount: err.retryCount
        });
      }
      if (err && typeof err === "object" && "status" in err) {
        return sendJson(res, err.status, { error: err.code || "BAD_REQUEST", message: err.message });
      }
      return sendJson(res, 500, { error: "INTERNAL_ERROR", message: "Lỗi hệ thống interaction-service." });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("server.mjs")) {
  const server = createInteractionServer();
  server.listen(PORT, HOST, () => {
    console.log(`[interaction-service] listening on http://${HOST}:${PORT}`);
  });
}
