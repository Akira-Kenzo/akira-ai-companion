import { ApiError } from "@google/genai";
import { getGeminiApiKey } from "@/config/env";

export type GeminiErrorCode =
  | "missing_api_key"
  | "invalid_api_key"
  | "rate_limited"
  | "model_not_found"
  | "overloaded"
  | "network"
  | "blocked"
  | "empty"
  | "timeout"
  | "unknown";

export class GeminiError extends Error {
  constructor(
    public code: GeminiErrorCode,
    public userMessage: string,
    public httpStatus: number,
    public retryable = false,
  ) {
    super(userMessage);
    this.name = "GeminiError";
  }
}

export const missingKeyError = () =>
  new GeminiError(
    "missing_api_key",
    "Gemini isn't configured yet. Set GEMINI_API_KEY in the server environment (see README) and restart.",
    503,
  );

/** Strip anything resembling the API key from a string before it is logged. */
export function redact(text: string): string {
  let out = text;
  const key = getGeminiApiKey();
  if (key) out = out.split(key).join("[redacted]");
  return out.replace(/AIza[0-9A-Za-z_\-]{20,}/g, "[redacted]");
}

export function toGeminiError(e: unknown): GeminiError {
  if (e instanceof GeminiError) return e;

  const message = e instanceof Error ? e.message : String(e);
  const lower = message.toLowerCase();
  const status = e instanceof ApiError ? e.status : undefined;

  if (e instanceof Error && e.name === "AbortError") {
    return new GeminiError("timeout", "The request was cancelled.", 499);
  }
  if (status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return new GeminiError(
      "rate_limited",
      "Akira is getting too many requests right now (Gemini rate limit). Give it a minute and try again.",
      429,
    );
  }
  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api key not valid") ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied")
  ) {
    return new GeminiError(
      "invalid_api_key",
      "Gemini rejected the API key. Check GEMINI_API_KEY on the server.",
      502,
    );
  }
  if (status === 404 || (lower.includes("model") && lower.includes("not found"))) {
    return new GeminiError(
      "model_not_found",
      "The configured Gemini model wasn't found. Check GEMINI_MODEL on the server.",
      502,
    );
  }
  if (status === 503 || status === 500 || status === 502 || status === 504 || lower.includes("overloaded") || lower.includes("unavailable")) {
    return new GeminiError(
      "overloaded",
      "Gemini is overloaded or temporarily down. Please try again in a moment.",
      503,
      true,
    );
  }
  if (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("etimedout") ||
    lower.includes("network") ||
    lower.includes("socket")
  ) {
    return new GeminiError("network", "Couldn't reach Gemini (network problem). Check the connection and try again.", 503, true);
  }
  return new GeminiError("unknown", "Something went wrong while talking to Gemini. Please try again.", 502);
}
