import "dotenv/config";

/**
 * Central place for reading server-side configuration.
 * Never import this from client components (it touches secrets).
 */
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

const PLACEHOLDERS = new Set(["your_gemini_api_key_here", "your_supported_gemini_model", ""]);

function clean(v: string | undefined): string | null {
  const t = v?.trim();
  if (!t || PLACEHOLDERS.has(t)) return null;
  return t;
}

export function getGeminiApiKey(): string | null {
  return clean(process.env.GEMINI_API_KEY);
}

export function getGeminiModel(): string {
  return clean(process.env.GEMINI_MODEL) ?? DEFAULT_GEMINI_MODEL;
}

/** Tunables for context management. */
export const CONTEXT = {
  /** Max recent messages sent to Gemini verbatim. */
  maxRecentMessages: 30,
  /** When unsummarised messages exceed this, older ones are folded into the summary. */
  summarizeThreshold: 24,
  /** Number of most-recent messages kept verbatim after summarising. */
  keepAfterSummary: 12,
  /** Max long-term memories injected per request. */
  maxMemoriesInPrompt: 22,
  /** Hard cap on characters of a single user message. */
  maxUserMessageChars: 4000,
} as const;
