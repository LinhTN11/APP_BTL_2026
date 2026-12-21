export class ServiceCallError extends Error {
  constructor(
    status,
    code,
    message,
    { retryCount = 0, isTimeout = false, circuitState = "CLOSED", serviceKey = "default", details = null } = {}
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryCount = retryCount;
    this.isTimeout = isTimeout;
    this.circuitState = circuitState;
    this.serviceKey = serviceKey;
    this.details = details;
  }
}

const circuits = new Map();

function getThreshold() {
  return Number(process.env.CIRCUIT_FAILURE_THRESHOLD || 3);
}

function getResetTimeoutMs() {
  return Number(process.env.CIRCUIT_RESET_TIMEOUT_MS || 10000);
}

function ensureCircuit(serviceKey) {
  if (!circuits.has(serviceKey)) {
    circuits.set(serviceKey, { state: "CLOSED", failureCount: 0, openedAt: 0 });
  }
  const c = circuits.get(serviceKey);
  if (c.state === "OPEN" && Date.now() - c.openedAt >= getResetTimeoutMs()) {
    c.state = "HALF_OPEN";
  }
  return c;
}

export function getAllCircuitStates() {
  const result = {};
  for (const key of ["profile-service", "chat-service"]) {
    const c = ensureCircuit(key);
    result[key] = {
      state: c.state,
      failureCount: c.failureCount,
      threshold: getThreshold(),
      resetTimeoutMs: getResetTimeoutMs()
    };
  }
  return result;
}

export function resetAllCircuits() {
  circuits.clear();
}

function recordSuccess(serviceKey) {
  const c = ensureCircuit(serviceKey);
  c.state = "CLOSED";
  c.failureCount = 0;
  c.openedAt = 0;
}

function recordInfraFailure(serviceKey) {
  const c = ensureCircuit(serviceKey);
  c.failureCount += 1;
  if (c.state === "HALF_OPEN" || c.failureCount >= getThreshold()) {
    c.state = "OPEN";
    c.openedAt = Date.now();
  }
}

export async function callServiceJson(
  url,
  {
    serviceKey = "profile-service",
    method = "GET",
    headers = {},
    body = undefined,
    timeoutMs = Number(process.env.INTER_SERVICE_TIMEOUT_MS || 2000),
    maxRetries = Number(process.env.INTER_SERVICE_MAX_RETRIES || 2)
  } = {}
) {
  const current = ensureCircuit(serviceKey);
  if (current.state === "OPEN") {
    throw new ServiceCallError(
      503,
      "CIRCUIT_OPEN",
      `Circuit Breaker tới ${serviceKey} đang mở (lỗi liên tiếp), từ chối nhanh để bảo vệ hệ thống.`,
      { retryCount: 0, isTimeout: false, circuitState: "OPEN", serviceKey }
    );
  }

  let attempt = 0;
  let lastErr = null;

  while (attempt <= maxRetries) {
    try {
      const response = await fetch(url, {
        method,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...headers
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs)
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (response.ok) {
        recordSuccess(serviceKey);
        return { status: response.status, data: payload, retryCount: attempt, circuitState: current.state };
      }

      // Lỗi nghiệp vụ 4xx: KHÔNG retry, KHÔNG tính vào lỗi hạ tầng của Circuit Breaker
      if (response.status >= 400 && response.status < 500) {
        recordSuccess(serviceKey);
        throw new ServiceCallError(
          response.status,
          payload?.error || "UPSTREAM_BUSINESS_ERROR",
          payload?.message || `Lỗi nghiệp vụ từ ${serviceKey} (${response.status}).`,
          { retryCount: attempt, isTimeout: false, circuitState: current.state, serviceKey, details: payload }
        );
      }

      lastErr = new ServiceCallError(
        503,
        "UPSTREAM_UNAVAILABLE",
        payload?.message || `${serviceKey} gặp lỗi hạ tầng (${response.status}).`,
        { retryCount: attempt, isTimeout: false, circuitState: current.state, serviceKey, details: payload }
      );
    } catch (err) {
      if (err instanceof ServiceCallError && err.status >= 400 && err.status < 500) {
        throw err;
      }

      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      lastErr = new ServiceCallError(
        isTimeout ? 504 : 503,
        isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
        isTimeout
          ? `Quá thời gian chờ (${timeoutMs}ms) khi gọi ${serviceKey}.`
          : `Không thể kết nối tới ${serviceKey}.`,
        { retryCount: attempt, isTimeout, circuitState: current.state, serviceKey }
      );
    }

    if (attempt === maxRetries) {
      break;
    }

    const backoffMs = 150 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
    attempt += 1;
  }

  recordInfraFailure(serviceKey);
  if (lastErr) {
    lastErr.circuitState = ensureCircuit(serviceKey).state;
  }
  throw lastErr;
}
