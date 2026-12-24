import { ApiError } from "../shared.js";

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiCompletionRequest {
  messages: AiChatMessage[];
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
}

export interface AiCompletionResult {
  content: string;
  model: string;
  mode: "real" | "demo";
}

export interface AiProvider {
  readonly model: string;
  readonly mode: "real" | "demo";
  complete(request: AiCompletionRequest): Promise<AiCompletionResult>;
}

export interface OpenRouterConfig {
  apiKey: string;
  model: string;
  fallbackModel?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

const RETRYABLE_STATUSES = new Set([401, 404, 429, 502, 503]);
const EXTRA_FREE_FALLBACKS = [
  "meta-llama/llama-3.2-3b-instruct:free",
  "google/gemma-3-4b-it:free",
];

async function callOpenRouter(
  config: OpenRouterConfig,
  model: string,
  request: AiCompletionRequest
): Promise<AiCompletionResult> {
  const baseUrl = (config.baseUrl ?? "https://openrouter.ai/api/v1").replace(
    /\/+$/,
    ""
  );
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Gap Dating App",
      },
      body: JSON.stringify({
        model,
        messages: request.messages,
        max_tokens: Math.max(request.maxTokens ?? 1200, 1200),
        temperature: request.temperature ?? 0.6,
        ...(model === "openrouter/free" || model.includes("reasoning")
          ? { reasoning: { effort: "low" } }
          : {}),
      }),
      signal: AbortSignal.timeout(config.timeoutMs ?? 60_000),
    });
  } catch (error: any) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(
        504,
        "AI_TIMEOUT",
        "Nhà cung cấp AI phản hồi quá chậm; hãy thử lại sau"
      );
    }
    throw new ApiError(
      503,
      "AI_PROVIDER_UNAVAILABLE",
      "Không thể kết nối tới nhà cung cấp AI"
    );
  }

  if (!response.ok) {
    const err: any = new ApiError(
      503,
      "AI_PROVIDER_UNAVAILABLE",
      `Nhà cung cấp AI tạm thời không khả dụng (HTTP ${response.status})`
    );
    err.upstreamStatus = response.status;
    throw err;
  }

  let data: any;
  try {
    const rawText = (await response.text()).trim();
    data = JSON.parse(rawText);
  } catch {
    const err: any = new ApiError(
      503,
      "AI_PROVIDER_UNAVAILABLE",
      "Phản hồi từ nhà cung cấp AI không hợp lệ"
    );
    err.invalidJson = true;
    throw err;
  }
  const message = data?.choices?.[0]?.message;
  const rawContent =
    typeof message?.content === "string" && message.content.trim()
      ? message.content.trim()
      : "";
  if (!rawContent) {
    const err: any = new ApiError(
      503,
      "AI_PROVIDER_UNAVAILABLE",
      "Nhà cung cấp AI không trả về nội dung"
    );
    err.emptyContent = true;
    throw err;
  }
  return {
    content: rawContent,
    model: typeof data?.model === "string" ? data.model : model,
    mode: "real",
  };
}

/**
 * Creates an OpenRouter chat-completions provider configured with a free model
 * and fallback retries on transient provider unavailability.
 */
export function createOpenRouterProvider(config: OpenRouterConfig): AiProvider {
  const candidates = [
    ...new Set(
      [
        config.model,
        config.fallbackModel,
        ...EXTRA_FREE_FALLBACKS,
      ].filter((m): m is string => typeof m === "string" && !!m.trim())
    ),
  ];
  return {
    model: config.model,
    mode: "real",
    async complete(request) {
      let lastError: unknown;
      for (const model of candidates) {
        try {
          return await callOpenRouter(config, model, request);
        } catch (error: any) {
          lastError = error;
          const retryable =
            error instanceof ApiError &&
            (RETRYABLE_STATUSES.has((error as any).upstreamStatus) ||
              (error as any).emptyContent === true ||
              (error as any).invalidJson === true ||
              error.code === "AI_TIMEOUT");
          if (!retryable) {
            throw error;
          }
        }
      }
      throw lastError;
    },
  };
}
