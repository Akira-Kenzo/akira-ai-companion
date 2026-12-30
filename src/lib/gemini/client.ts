import "server-only";
import { GoogleGenAI, type Content } from "@google/genai";
import { getGeminiApiKey, getGeminiModel } from "@/config/env";
import { GeminiError, missingKeyError, redact, toGeminiError } from "./errors";

/**
 * Server-only Gemini wrapper. The API key is read from process.env.GEMINI_API_KEY
 * and never leaves the server.
 */
const g = globalThis as typeof globalThis & { __akiraGenAI?: { key: string; client: GoogleGenAI } };

function getClient(): GoogleGenAI {
  const key = getGeminiApiKey();
  if (!key) throw missingKeyError();
  if (!g.__akiraGenAI || g.__akiraGenAI.key !== key) {
    g.__akiraGenAI = { key, client: new GoogleGenAI({ apiKey: key }) };
  }
  return g.__akiraGenAI.client;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function logError(where: string, e: unknown, mapped: GeminiError) {
  const raw = e instanceof Error ? e.message : String(e);
  console.error(`[gemini:${where}] ${mapped.code}: ${redact(raw).slice(0, 300)}`);
}

export interface StreamOptions {
  system: string;
  contents: Content[];
  signal?: AbortSignal;
}

/**
 * Streams a chat reply as text chunks. Retries transient failures (only before
 * any text has been emitted). Throws GeminiError.
 */
export async function* streamChatReply(opts: StreamOptions): AsyncGenerator<string> {
  const client = getClient();
  const model = getGeminiModel();
  let attempt = 0;

  while (true) {
    let emitted = false;
    let blockedReason: string | undefined;
    try {
      const stream = await client.models.generateContentStream({
        model,
        contents: opts.contents,
        config: {
          systemInstruction: opts.system,
          temperature: 1,
          topP: 0.95,
          maxOutputTokens: 2048,
          abortSignal: opts.signal,
        },
      });
      for await (const chunk of stream) {
        blockedReason = chunk.promptFeedback?.blockReason ?? blockedReason;
        const text = chunk.text;
        if (text) {
          emitted = true;
          yield text;
        }
      }
      if (!emitted) {
        throw blockedReason
          ? new GeminiError("blocked", "Gemini blocked that message. Try rephrasing it.", 422)
          : new GeminiError("empty", "Gemini returned an empty reply. Please try again.", 502, true);
      }
      return;
    } catch (e) {
      const err = toGeminiError(e);
      logError("stream", e, err);
      if (!emitted && err.retryable && attempt < 2 && !opts.signal?.aborted) {
        attempt += 1;
        await sleep(700 * 2 ** attempt);
        continue;
      }
      throw err;
    }
  }
}

/** One-shot JSON/text generation for background tasks (memory extraction, summaries). */
export async function generateBackground(opts: {
  system: string;
  prompt: string;
  json?: boolean;
  maxOutputTokens?: number;
}): Promise<string> {
  const client = getClient();
  const model = getGeminiModel();
  try {
    const res = await client.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
      config: {
        systemInstruction: opts.system,
        temperature: 0.2,
        maxOutputTokens: opts.maxOutputTokens ?? 1024,
        ...(opts.json ? { responseMimeType: "application/json" } : {}),
      },
    });
    return res.text ?? "";
  } catch (e) {
    const err = toGeminiError(e);
    logError("background", e, err);
    throw err;
  }
}
