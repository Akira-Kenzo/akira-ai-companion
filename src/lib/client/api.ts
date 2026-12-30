import type { ConversationDTO, MessageDTO } from "@/config/profile";

export class ClientApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

function handleUnauthorised(status: number) {
  if (status === 401 && typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
    });
  } catch {
    throw new ClientApiError("Can't reach the server. Check your internet connection.", 0, "network");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body */
  }
  if (!res.ok) {
    handleUnauthorised(res.status);
    const d = (data ?? {}) as { error?: string; code?: string };
    throw new ClientApiError(d.error ?? `Request failed (${res.status}).`, res.status, d.code);
  }
  return data as T;
}

export type ChatStreamEvent =
  | { type: "meta"; conversation: ConversationDTO; isNew: boolean; userMessage: MessageDTO | null }
  | { type: "delta"; text: string }
  | { type: "done"; message: MessageDTO }
  | { type: "error"; code: string; message: string };

/** POSTs to /api/chat and yields NDJSON events as they stream in. */
export async function* streamChat(
  body: { conversationId: string | null; message?: string; regenerate?: boolean },
  signal?: AbortSignal,
): AsyncGenerator<ChatStreamEvent> {
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    throw new ClientApiError("Can't reach the server. Check your internet connection.", 0, "network");
  }

  if (!res.ok || !res.body) {
    handleUnauthorised(res.status);
    let d: { error?: string; code?: string } = {};
    try {
      d = await res.json();
    } catch {
      /* ignore */
    }
    throw new ClientApiError(d.error ?? `Request failed (${res.status}).`, res.status, d.code);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        try {
          yield JSON.parse(line) as ChatStreamEvent;
        } catch {
          /* skip malformed line */
        }
      }
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    throw new ClientApiError("The connection dropped while Akira was replying.", 0, "network");
  }
}
