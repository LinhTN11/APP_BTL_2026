import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createProfileServer } from "./profile-service/src/server.mjs";
import { createInteractionServer } from "./interaction-service/src/server.mjs";
import { resetCircuitBreaker } from "./interaction-service/src/http-client.mjs";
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
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "gap-ms-test-"));
  process.env.DATA_DIR = tmpDir;
  process.env.INTER_SERVICE_TIMEOUT_MS = "1000";
  process.env.INTER_SERVICE_MAX_RETRIES = "2";
  process.env.CIRCUIT_FAILURE_THRESHOLD = "2";
  process.env.CIRCUIT_RESET_TIMEOUT_MS = "500";
  process.env.GATEWAY_TIMEOUT_MS = "3000";
  resetCircuitBreaker();

  let profileServer = createProfileServer();
  let profileUrl = await startServer(profileServer);
  process.env.PROFILE_SERVICE_URL = profileUrl;

  const interactionServer = createInteractionServer();
  const interactionUrl = await startServer(interactionServer);
  process.env.INTERACTION_SERVICE_URL = interactionUrl;

  const gatewayServer = createGatewayServer();
  const gwUrl = await startServer(gatewayServer);

  try {
    console.log("=== 1. KIỂM TRA HEALTH & CHỨC NĂNG CƠ BẢN QUA GATEWAY ===");
    const health = await timedFetch(`${gwUrl}/health`);
    assert.equal(health.status, 200);
    assert.equal(health.body.status, "ok");
    console.log("Health:", health.body);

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

    // Kiểm tra JWT: token giả phải bị API Gateway từ chối 401 ngay lập tức
    assert.equal(tokenA.split(".").length, 3, "Session token phải là JWT 3 phần");
    const badJwtRes = await timedFetch(`${gwUrl}/v1/profiles/me`, {
      headers: { Authorization: "Bearer header.payload.fakesig" }
    });
    assert.equal(badJwtRes.status, 401);
    assert.equal(badJwtRes.body.error, "INVALID_JWT_SIGNATURE");
    console.log("JWT Gatekeeper OK: từ chối chữ ký giả 401");

    // Quy tắc nghiệp vụ 422 (< 18 tuổi)
    const underage = await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ displayName: "Alice", age: 17, gender: "female", bio: "Underage test" })
    });
    assert.equal(underage.status, 422);
    console.log("422 Underage OK:", underage.body.error);

    // Tạo hồ sơ A & B
    await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ displayName: "Alice", age: 22, gender: "female", bio: "Thich ca phe" })
    });
    await timedFetch(`${gwUrl}/v1/profiles/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ displayName: "Bob", age: 24, gender: "male", bio: "Thich am nhac" })
    });

    // A Like B
    const swipeA = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, action: "like" })
    });
    assert.equal(swipeA.status, 201);
    assert.equal(swipeA.body.matched, false);

    // Test Saga Rollback (Bước 3 lỗi 422)
    const sagaRollback = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenB}`,
        "x-simulate-stats-error": "422"
      },
      body: JSON.stringify({ targetUserId: userA, action: "like" })
    });
    assert.equal(sagaRollback.status, 422);
    assert.equal(sagaRollback.body.sagaStatus, "ROLLED_BACK");
    console.log("Saga Rollback OK:", sagaRollback.body);

    // Test Saga Happy Path (B Like A -> Match COMPLETED)
    const swipeB = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ targetUserId: userA, action: "like" })
    });
    assert.equal(swipeB.status, 201);
    assert.equal(swipeB.body.matched, true);
    assert.equal(swipeB.body.sagaStatus, "COMPLETED");
    const matchId = swipeB.body.match.id;
    console.log("Saga Match COMPLETED:", matchId);

    // Chat & 403 người thứ 3
    const sendMsg = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ content: "Hello Bob!" })
    });
    assert.equal(sendMsg.status, 201);

    const thirdUserRead = await timedFetch(`${gwUrl}/v1/chats/${matchId}/messages`, {
      headers: { Authorization: `Bearer ${tokenC}` }
    });
    assert.equal(thirdUserRead.status, 403);
    console.log("403 Third-user deny OK");

    console.log("\n=== 2. THỬ NGHIỆM LỖI TÌNH HUỐNG 1: LÀM CHẬM PROFILE-SERVICE (DELAY 1600ms > TIMEOUT 1000ms) ===");
    // Tạo User D để test Saga PENDING khi profile-service chậm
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

    // Gọi A Like D khi profile-service bị làm chậm 1600ms (chỉ chậm ở bước match-stats để thấy trạng thái PENDING)
    // Dùng x-simulate-delay-ms trên interaction-service truyền xuống bước 3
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
    console.log("Khi profile-service chậm (1600ms > timeout 1000ms):", {
      status: slowRes.status,
      durationMs: slowRes.durationMs,
      sagaStatus: slowRes.body.sagaStatus,
      retryCount: slowRes.body.retryCount
    });
    assert.equal(slowRes.status, 202);
    assert.equal(slowRes.body.sagaStatus, "PENDING");

    // Sau khi bỏ delay: đo lại tốc độ bình thường
    const normalRes = await timedFetch(`${gwUrl}/v1/profiles/discover`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    console.log("Sau khi bỏ delay (bình thường):", {
      status: normalRes.status,
      durationMs: normalRes.durationMs
    });

    console.log("\n=== 3. THỬ NGHIỆM LỖI TÌNH HUỐNG 2: TẮT PROFILE-SERVICE & CIRCUIT BREAKER ===");
    await stopServer(profileServer);
    const downGwRes = await timedFetch(`${gwUrl}/v1/profiles/me`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    console.log("Khi tắt profile-service (gọi qua Gateway):", {
      status: downGwRes.status,
      durationMs: downGwRes.durationMs,
      error: downGwRes.body.error
    });
    assert.equal(downGwRes.status, 503);

    // Gọi lần 1 & 2 qua Gateway -> interaction-service retry rồi tăng failureCount -> mở Circuit Breaker
    const downInter1 = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, action: "like" })
    });
    const downInter2 = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, action: "like" })
    });
    assert.equal(downInter1.status, 503);
    assert.equal(downInter2.status, 503);

    // Lần 3: Circuit Breaker đã OPEN -> từ chối tức thì (CIRCUIT_OPEN, không retry)
    const circuitOpenRes = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, action: "like" })
    });
    console.log("Khi Circuit Breaker OPEN:", {
      status: circuitOpenRes.status,
      durationMs: circuitOpenRes.durationMs,
      error: circuitOpenRes.body.error,
      retryCount: circuitOpenRes.body.retryCount
    });
    assert.equal(circuitOpenRes.status, 503);
    assert.equal(circuitOpenRes.body.error, "CIRCUIT_OPEN");

    // Bật lại profile-service và đợi hết resetTimeoutMs (500ms) -> HALF_OPEN -> CLOSED
    const port = Number(new URL(profileUrl).port);
    profileServer = createProfileServer();
    await startServer(profileServer, port);
    await new Promise((r) => setTimeout(r, 550));

    const recoverSwipe = await timedFetch(`${gwUrl}/v1/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ targetUserId: userB, action: "pass" })
    });
    assert.equal(recoverSwipe.status, 201);

    const recovered = await timedFetch(`${gwUrl}/health`);
    console.log("Sau khi bật lại profile-service (Circuit Breaker CLOSED):", {
      status: recovered.status,
      durationMs: recovered.durationMs,
      body: recovered.body
    });
    assert.equal(recovered.status, 200);
    console.log("\nALL MICROSERVICES TESTS PASSED!");
  } finally {
    await stopServer(gatewayServer);
    await stopServer(interactionServer);
    await stopServer(profileServer);
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
