import http from "node:http";
import crypto from "node:crypto";
import { loadDb, saveDb } from "./store.mjs";

const PORT = Number(process.env.PORT || 3003);
const HOST = process.env.HOST || "0.0.0.0";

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

export function createChatServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;
    const method = req.method || "GET";

    try {
      if (method === "GET" && pathname === "/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "chat-service",
          modules: ["chat", "idempotency", "read-cursors"],
          timestamp: new Date().toISOString()
        });
      }

      // === NỘI BỘ: matching-service tạo phòng chat khi có Match ===
      if (method === "POST" && pathname === "/v1/internal/rooms") {
        const body = await readBody(req);
        const matchId = typeof body.matchId === "string" ? body.matchId.trim() : "";
        const participants = Array.isArray(body.participants) ? body.participants : [];
        if (!matchId || participants.length !== 2) {
          return sendJson(res, 400, { error: "VALIDATION_ERROR", message: "Cần matchId và đúng 2 participants." });
        }

        const db = await loadDb();
        let room = db.rooms.find((r) => r.matchId === matchId);
        if (!room) {
          room = {
            matchId,
            participants,
            status: "ACTIVE",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          db.rooms.push(room);
          await saveDb(db);
        }
        return sendJson(res, 201, { room });
      }

      // === NỘI BỘ: matching-service thu hồi quyền phòng chat khi Unmatch/Block ===
      const revokeMatch = pathname.match(/^\/v1\/internal\/rooms\/([^/]+)\/revoke$/);
      if (method === "POST" && revokeMatch) {
        const matchId = decodeURIComponent(revokeMatch[1]);
        const body = await readBody(req);
        const db = await loadDb();
        const room = db.rooms.find((r) => r.matchId === matchId);
        if (!room) {
          return sendJson(res, 404, { error: "ROOM_NOT_FOUND", message: "Không tìm thấy phòng chat." });
        }
        room.status = "REVOKED";
        room.revokeReason = typeof body.reason === "string" ? body.reason : "REVOKED";
        room.updatedAt = new Date().toISOString();
        await saveDb(db);
        return sendJson(res, 200, { revoked: true, room });
      }

      const userId = getUserId(req);
      if (!userId) {
        return sendJson(res, 401, {
          error: "UNAUTHORIZED",
          message: "Thiếu thông tin xác thực x-user-id (phải đi qua API Gateway)."
        });
      }

      // === API CHAT: ĐỌC / GỬI TIN NHẮN (CÓ IDEMPOTENCY clientMessageId) ===
      const chatMessagesRoute = pathname.match(/^\/v1\/chats\/([^/]+)\/messages$/);
      if (chatMessagesRoute) {
        const matchId = decodeURIComponent(chatMessagesRoute[1]);
        const db = await loadDb();
        const room = db.rooms.find((r) => r.matchId === matchId);
        if (!room) {
          return sendJson(res, 404, { error: "MATCH_NOT_FOUND", message: "Không tìm thấy phòng chat." });
        }
        if (!room.participants.includes(userId)) {
          return sendJson(res, 403, {
            error: "NOT_IN_MATCH",
            message: "Quy tắc nghiệp vụ: Chỉ thành viên trong Match mới được truy cập hội thoại."
          });
        }
        if (room.status !== "ACTIVE") {
          return sendJson(res, 409, {
            error: "INTERACTION_BLOCKED",
            message: "Quyền truy cập phòng chat đã bị thu hồi do Unmatch hoặc Block."
          });
        }

        if (method === "GET") {
          const messages = db.messages.filter((m) => m.matchId === matchId);
          return sendJson(res, 200, { matchId, messages, count: messages.length });
        }

        if (method === "POST") {
          const body = await readBody(req);
          const content = typeof body.content === "string" ? body.content.trim() : "";
          const clientMessageId =
            typeof body.clientMessageId === "string" && body.clientMessageId.trim()
              ? body.clientMessageId.trim()
              : null;

          if (!content) {
            return sendJson(res, 400, { error: "EMPTY_MESSAGE", message: "Nội dung tin nhắn không được rỗng." });
          }

          // Chống trùng tin nhắn bằng clientMessageId (Idempotency)
          if (clientMessageId) {
            const existing = db.messages.find(
              (m) => m.matchId === matchId && m.senderId === userId && m.clientMessageId === clientMessageId
            );
            if (existing) {
              if (existing.content === content) {
                return sendJson(res, 200, { message: existing, deduplicated: true });
              }
              return sendJson(res, 409, {
                error: "MESSAGE_RETRY_CONFLICT",
                message: "clientMessageId đã được sử dụng cho nội dung tin nhắn khác."
              });
            }
          }

          const msg = {
            id: `msg_${crypto.randomUUID().slice(0, 8)}`,
            matchId,
            senderId: userId,
            clientMessageId,
            content,
            createdAt: new Date().toISOString()
          };
          db.messages.push(msg);
          await saveDb(db);
          return sendJson(res, 201, { message: msg, deduplicated: false });
        }
      }

      // === API ĐÁNH DẤU ĐÃ ĐỌC ===
      const readRoute = pathname.match(/^\/v1\/chats\/([^/]+)\/read$/);
      if (method === "POST" && readRoute) {
        const matchId = decodeURIComponent(readRoute[1]);
        const db = await loadDb();
        const room = db.rooms.find((r) => r.matchId === matchId);
        if (!room) {
          return sendJson(res, 404, { error: "MATCH_NOT_FOUND", message: "Không tìm thấy phòng chat." });
        }
        if (!room.participants.includes(userId)) {
          return sendJson(res, 403, { error: "NOT_IN_MATCH", message: "Bạn không thuộc phòng chat này." });
        }

        const body = await readBody(req);
        const lastReadMessageId = typeof body.messageId === "string" ? body.messageId.trim() : null;
        const cursor = {
          matchId,
          userId,
          lastReadMessageId,
          readAt: new Date().toISOString()
        };
        const idx = db.readCursors.findIndex((c) => c.matchId === matchId && c.userId === userId);
        if (idx >= 0) db.readCursors[idx] = cursor;
        else db.readCursors.push(cursor);
        await saveDb(db);
        return sendJson(res, 200, { readCursor: cursor });
      }

      return sendJson(res, 404, { error: "NOT_FOUND", message: `Route ${method} ${pathname} không tồn tại.` });
    } catch (err) {
      if (err && typeof err === "object" && "status" in err) {
        return sendJson(res, err.status, { error: err.code || "BAD_REQUEST", message: err.message });
      }
      return sendJson(res, 500, { error: "INTERNAL_ERROR", message: "Lỗi hệ thống chat-service." });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("server.mjs")) {
  const server = createChatServer();
  server.listen(PORT, HOST, () => {
    console.log(`[chat-service] listening on http://${HOST}:${PORT}`);
  });
}
