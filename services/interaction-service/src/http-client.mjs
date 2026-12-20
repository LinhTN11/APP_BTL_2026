export class ServiceCallError extends Error {
  constructor(status, code, message, { retryCount = 0, isTimeout = false, details = null } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryCount = retryCount;
    this.isTimeout = isTimeout;
    this.details = details;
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
        return { status: response.status, data: payload, retryCount: attempt };
      }

      // Lỗi nghiệp vụ 4xx: KHÔNG retry, trả nguyên lỗi nghiệp vụ
      if (response.status >= 400 && response.status < 500) {
        throw new ServiceCallError(
          response.status,
          payload?.error || "UPSTREAM_BUSINESS_ERROR",
          payload?.message || `Lỗi nghiệp vụ từ service đích (${response.status}).`,
          { retryCount: attempt, isTimeout: false, details: payload }
        );
      }

      // Lỗi 5xx từ service đích: có thể retry
      lastErr = new ServiceCallError(
        503,
        "UPSTREAM_UNAVAILABLE",
        payload?.message || `Service đích gặp lỗi hạ tầng (${response.status}).`,
        { retryCount: attempt, isTimeout: false, details: payload }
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
        { retryCount: attempt, isTimeout }
      );
    }

    if (attempt === maxRetries) {
      break;
    }

    const backoffMs = 150 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
    attempt += 1;
  }

  throw lastErr;
}
