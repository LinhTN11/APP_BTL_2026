export class ServiceCallError extends Error {
  constructor(
    status,
    code,
    message,
    { retryCount = 0, isTimeout = false, circuitState = "CLOSED", details = null } = {}
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryCount = retryCount;
    this.isTimeout = isTimeout;
    this.circuitState = circuitState;
    this.details = details;
  }
}

const circuit = {
  state: "CLOSED", // CLOSED | OPEN | HALF_OPEN
  failureCount: 0,
  openedAt: 0
};

function getThreshold() {
  return Number(process.env.CIRCUIT_FAILURE_THRESHOLD || 3);
}

function getResetTimeoutMs() {
  return Number(process.env.CIRCUIT_RESET_TIMEOUT_MS || 10000);
}

export function getCircuitState() {
  if (circuit.state === "OPEN" && Date.now() - circuit.openedAt >= getResetTimeoutMs()) {
    circuit.state = "HALF_OPEN";
  }
  return {
    state: circuit.state,
    failureCount: circuit.failureCount,
    threshold: getThreshold(),
    resetTimeoutMs: getResetTimeoutMs()
  };
}

export function resetCircuitBreaker() {
  circuit.state = "CLOSED";
  circuit.failureCount = 0;
  circuit.openedAt = 0;
}

function recordSuccess() {
  circuit.state = "CLOSED";
  circuit.failureCount = 0;
  circuit.openedAt = 0;
}

function recordInfraFailure() {
  circuit.failureCount += 1;
  if (circuit.state === "HALF_OPEN" || circuit.failureCount >= getThreshold()) {
    circuit.state = "OPEN";
    circuit.openedAt = Date.now();
  }
}

export async function callServiceJson(
  url,
  {
    method = "GET",
    headers = {},
    body = undefined,
    timeoutMs = Number(process.env.INTER_SERVICE_TIMEOUT_MS || 2000),
    maxRetries = Number(process.env.INTER_SERVICE_MAX_RETRIES || 2)
  } = {}
) {
  const current = getCircuitState();
  if (current.state === "OPEN") {
    throw new ServiceCallError(
      503,
      "CIRCUIT_OPEN",
      "Circuit Breaker đang mở (profile-service lỗi liên tiếp), từ chối nhanh để bảo vệ hệ thống.",
      { retryCount: 0, isTimeout: false, circuitState: "OPEN" }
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
        recordSuccess();
        return { status: response.status, data: payload, retryCount: attempt, circuitState: circuit.state };
      }

      // Lỗi nghiệp vụ 4xx: KHÔNG retry, KHÔNG tính vào lỗi hạ tầng của Circuit Breaker
      if (response.status >= 400 && response.status < 500) {
        recordSuccess();
        throw new ServiceCallError(
          response.status,
          payload?.error || "UPSTREAM_BUSINESS_ERROR",
          payload?.message || `Lỗi nghiệp vụ từ service đích (${response.status}).`,
          { retryCount: attempt, isTimeout: false, circuitState: circuit.state, details: payload }
        );
      }

      lastErr = new ServiceCallError(
        503,
        "UPSTREAM_UNAVAILABLE",
        payload?.message || `Service đích gặp lỗi hạ tầng (${response.status}).`,
        { retryCount: attempt, isTimeout: false, circuitState: circuit.state, details: payload }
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
          ? `Quá thời gian chờ (${timeoutMs}ms) khi gọi ${url}.`
          : `Không thể kết nối tới ${url}.`,
        { retryCount: attempt, isTimeout, circuitState: circuit.state }
      );
    }

    if (attempt === maxRetries) {
      break;
    }

    const backoffMs = 150 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
    attempt += 1;
  }

  recordInfraFailure();
  if (lastErr) {
    lastErr.circuitState = circuit.state;
  }
  throw lastErr;
}
