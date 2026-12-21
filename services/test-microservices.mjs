import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createProfileServer } from "./profile-service/src/server.mjs";
import { createMatchingServer } from "./matching-service/src/server.mjs";
import { resetAllCircuits } from "./matching-service/src/http-client.mjs";
import { createChatServer } from "./chat-service/src/server.mjs";
import { createGatewayServer } from "./api-gateway/src/server.mjs";

async function startServer(server, port = 0) {
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  const addr = server.address();
  return `http://127.0.0.1:${addr.port}`;
}

async function stopServer(server) {
  if (!server.listening) return;
  await new Promise((resolve) => server.close(resolve));
}

async function timedFetch(url, options = {}) {
  const start = performance.now();
  const res = await fetch(url, options);
  const durationMs = Math.round(performance.now() - start);
  const body = await res.json().catch(() => ({}));
  return { status: res.status, durationMs, body, headers: res.headers };
}

async function run() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "gap-ms3-test-"));
  process.env.DATA_DIR = tmpDir;
  process.env.INTER_SERVICE_TIMEOUT_MS = "1000";
  process.env.INTER_SERVICE_MAX_RETRIES = "2";
  process.env.CIRCUIT_FAILURE_THRESHOLD = "2";
  process.env.CIRCUIT_RESET_TIMEOUT_MS = "500";
  process.env.GATEWAY_TIMEOUT_MS = "5000";
  resetAllCircuits();

  let profileServer = createProfileServer();
  const profileUrl = await startServer(profileServer);
  process.env.PROFILE_SERVICE_URL = profileUrl;

  let chatServer = createChatServer();
  const chatUrl = await startServer(chatServer);
  process.env.CHAT_SERVICE_URL = chatUrl;

  const matchingServer = createMatchingServer();
  const matchingUrl = await startServer(matchingServer);
  process.env.MATCHING_SERVICE_URL = matchingUrl;

  const gatewayServer = createGatewayServer();
  const gwUrl = await startServer(gatewayServer);

  try {
    console.log("=== 1. HEALTH & 9 NHÓM CHỨC NĂNG QUA API GATEWAY ===");
    const health = await timedFetch(`${gwUrl}/health`);
    assert.equal(health.status, 200);
    assert.equal(health.body.upstreams["profile-service"], "up");
    assert.equal(health.body.upstreams["matching-service"], "up");
    assert.equal(health.body.upstreams["chat-service"], "up");
    console.log("Health 3 services UP:", health.body.upstreams);

    // 1. Auth JWT
    const authA = await timedFetch(`${gwUrl}/v1/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alice@test.com" })
    });
    const authB = await timedFetch(`${gwUrl}/v1/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bob@test.com" })
    });
    const authC = await timedFetch(`${gwUrl}/v1/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "charlie@test.com" })
    });
    const tokenA = authA.body.sessionToken;
    const tokenB = authB.body.sessionToken;
    const tokenC = authC.body.sessionToken;
    const userA = authA.body.userId;
    const userB = authB.body.userId;

    assert.equal(tokenA.split(".").length, 3);
    const badJwt = await timedFetch(`${gwUrl}/v1/profiles/me`, {
      headers: { Authorization: "Bearer a.b.c" }
    });
    assert.equal(badJwt.status, 401);
    console.log("Auth JWT Gateway OK (401 INVALID_JWT_SIGNATURE)");

    // 2. Profile (422 < 18 tuổi + tạo hợp lệ)
    const underage = await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ displayName: "Alice", age: 17, gender: "female", bio: "Test underage" })
    });
    assert.equal(underage.status, 422);

    await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ displayName: "Alice", age: 22, gender: "female", heightCm: 162, bio: "Thich ca phe" })
    });
    await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ displayName: "Bob", age: 24, gender: "male", heightCm: 175, bio: "Thich am nhac" })
    });

    // 3. Media (422 định dạng + 413 quá dung lượng + 201 hợp lệ)
    const badMime = await timedFetch(`${gwUrl}/v1/me/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ fileName: "bad.exe", mimeType: "application/x-msdownload", sizeBytes: 1000 })
    });
    assert.equal(badMime.status, 422);
    const tooLarge = await timedFetch(`${gwUrl}/v1/me/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ fileName: "huge.png", mimeType: "image/png", sizeBytes: 15 * 1024 * 1024 })
    });
    assert.equal(tooLarge.status, 413);
    const okMedia = await timedFetch(`${gwUrl}/v1/me/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ fileName: "avatar.png", mimeType: "image/png", sizeBytes: 200000 })
    });
    assert.equal(okMedia.status, 201);

    // 4. Preferences (422 minAge > maxAge + 200 hợp lệ)
    const badPref = await timedFetch(`${gwUrl}/v1/me/preferences`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ minAge: 35, maxAge: 20 })
    });
    assert.equal(badPref.status, 422);
    const okPref = await timedFetch(`${gwUrl}/v1/me/preferences`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ minAge: 20, maxAge: 30, minHeightCm: 160, maxHeightCm: 190 })
    });
    assert.equal(okPref.status, 200);

    // 5. Location (consent true)
    const okLoc = await timedFetch(`${gwUrl}/v1/me/location`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ consent: true, latitude: 21.0285, longitude: 105.8542, cityLabel: "Hà Nội" })
    });
    assert.equal(okLoc.status, 200);

    // 6. Discovery (gọi xuyên matching-service -> profile-service, không lộ GPS gốc)
    const disc = await timedFetch(`${gwUrl}/v1/discovery`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(disc.status, 200);
    assert.equal(disc.body.count, 1);
    assert.equal(disc.body.candidates[0].areaLabel, "Hà Nội");
    assert.equal(disc.body.candidates[0].latitude, undefined);
    console.log("Profile/Media/Preferences/Location/Discovery OK");

    // 7. Matching Saga qua 3 service (Rollback 422 -> Happy Path 201 COMPLETED)
    await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, action: "like" })
    });
    const rollbackRes = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenB}`,
        "x-simulate-stats-error": "422"
      },
      body: JSON.stringify({ targetUserId: userA, action: "like" })
    });
    assert.equal(rollbackRes.status, 422);
    assert.equal(rollbackRes.body.sagaStatus, "ROLLED_BACK");

    const matchRes = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ targetUserId: userA, action: "like" })
    });
    assert.equal(matchRes.status, 201);
    assert.equal(matchRes.body.sagaStatus, "COMPLETED");
    const matchId = matchRes.body.match.id;
    console.log("Saga 3-service Match COMPLETED:", matchId);

    // 8. Chat + Idempotency (clientMessageId) + 403 người thứ 3 + Read cursor
    const msg1 = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ clientMessageId: "cm_1", content: "Chao Bob!" })
    });
    assert.equal(msg1.status, 201);

    const msgDup = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ clientMessageId: "cm_1", content: "Chao Bob!" })
    });
    assert.equal(msgDup.status, 200);
    assert.equal(msgDup.body.deduplicated, true);

    const msgConflict = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ clientMessageId: "cm_1", content: "Noi dung khac!" })
    });
    assert.equal(msgConflict.status, 409);
    assert.equal(msgConflict.body.error, "MESSAGE_RETRY_CONFLICT");

    const thirdParty = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      headers: { Authorization: `Bearer ${tokenC}` }
    });
    assert.equal(thirdParty.status, 403);
    console.log("Chat Idempotency (200 dup / 409 conflict) & 403 deny OK");

    // 9. Safety: Report + Block xuyên dịch vụ (thu hồi phòng chat bên chat-service -> 409)
    const reportRes = await timedFetch(`${gwUrl}/v1/safety/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, reason: "Spam tin nhan" })
    });
    assert.equal(reportRes.status, 201);

    const blockRes = await timedFetch(`${gwUrl}/v1/safety/blocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, reason: "Chan nguoi dung" })
    });
    assert.equal(blockRes.status, 201);
    assert.equal(blockRes.body.chatRevokeStatus, "REVOKED");

    const chatAfterBlock = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ content: "Thu nhan sau khi bi block" })
    });
    assert.equal(chatAfterBlock.status, 409);
    console.log("Safety Report + Block revoke Chat (409 INTERACTION_BLOCKED) OK");

    console.log("\n=== 2. THỬ NGHIỆM LỖI TÌNH HUỐNG 1: LÀM CHẬM PROFILE-SERVICE (1600ms > TIMEOUT 1000ms) ===");
    const authD = await timedFetch(`${gwUrl}/v1/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "dave@test.com" })
    });
    const tokenD = authD.body.sessionToken;
    const userD = authD.body.userId;
    await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenD}` },
      body: JSON.stringify({ displayName: "Dave", age: 25, gender: "male", bio: "Thich du lich" })
    });
    await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenD}` },
      body: JSON.stringify({ targetUserId: userA, action: "like" })
    });

    process.env.GATEWAY_TIMEOUT_MS = "10000";
    const slowRes = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`,
        "x-simulate-delay-ms": "1600"
      },
      body: JSON.stringify({ targetUserId: userD, action: "like" })
    });
    console.log("Khi profile-service chậm (1600ms > 1000ms):", {
      status: slowRes.status,
      durationMs: slowRes.durationMs,
      sagaStatus: slowRes.body.sagaStatus,
      retryCount: slowRes.body.retryCount
    });
    assert.equal(slowRes.status, 202);
    assert.equal(slowRes.body.sagaStatus, "PENDING");

    const normalDisc = await timedFetch(`${gwUrl}/v1/discovery`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    console.log("Sau khi bỏ delay (bình thường):", {
      status: normalDisc.status,
      durationMs: normalDisc.durationMs
    });

    console.log("\n=== 3. THỬ NGHIỆM LỖI TÌNH HUỐNG 2: TẮT CHAT-SERVICE (PENDING_REVOKE) & TẮT PROFILE-SERVICE (CIRCUIT BREAKER) ===");
    // Tắt chat-service -> Block User D sẽ trả 202 PENDING_REVOKE thay vì mất trạng thái Block
    const chatPort = Number(new URL(chatUrl).port);
    await stopServer(chatServer);
    const blockWhenChatDown = await timedFetch(`${gwUrl}/v1/safety/blocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userD, reason: "Test PENDING_REVOKE" })
    });
    console.log("Khi tắt chat-service lúc Block:", {
      status: blockWhenChatDown.status,
      durationMs: blockWhenChatDown.durationMs,
      chatRevokeStatus: blockWhenChatDown.body.chatRevokeStatus,
      retryCount: blockWhenChatDown.body.retryCount
    });
    assert.equal(blockWhenChatDown.status, 202);
    assert.equal(blockWhenChatDown.body.chatRevokeStatus, "PENDING_REVOKE");

    // Bật lại chat-service
    chatServer = createChatServer();
    await startServer(chatServer, chatPort);

    // Tắt profile-service -> Kích hoạt Circuit Breaker (OPEN)
    const profilePort = Number(new URL(profileUrl).port);
    await stopServer(profileServer);
    await timedFetch(`${gwUrl}/v1/discovery`, { headers: { Authorization: `Bearer ${tokenA}` } });
    await timedFetch(`${gwUrl}/v1/discovery`, { headers: { Authorization: `Bearer ${tokenA}` } });
    const cbOpen = await timedFetch(`${gwUrl}/v1/discovery`, { headers: { Authorization: `Bearer ${tokenA}` } });
    console.log("Khi tắt profile-service & Circuit Breaker OPEN:", {
      status: cbOpen.status,
      durationMs: cbOpen.durationMs,
      error: cbOpen.body.error,
      retryCount: cbOpen.body.retryCount
    });
    assert.equal(cbOpen.status, 503);
    assert.equal(cbOpen.body.error, "CIRCUIT_OPEN");

    // Bật lại profile-service -> Phục hồi
    profileServer = createProfileServer();
    await startServer(profileServer, profilePort);
    await new Promise((r) => setTimeout(r, 550));
    const recovered = await timedFetch(`${gwUrl}/health`);
    console.log("Sau khi bật lại toàn bộ service:", {
      status: recovered.status,
      durationMs: recovered.durationMs,
      upstreams: recovered.body.upstreams
    });
    assert.equal(recovered.status, 200);
    console.log("\nALL 3-SERVICE MICROSERVICES TESTS PASSED!");
  } finally {
    await stopServer(gatewayServer);
    await stopServer(matchingServer);
    await stopServer(chatServer);
    await stopServer(profileServer);
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
