import { after } from "next/server";
import { CONTEXT } from "@/config/env";
import {
  createConversation,
  getConversation,
  isUuid,
} from "@/db/repositories/conversations";
import { addMessage, deleteMessage, getLastMessage } from "@/db/repositories/messages";
import { buildChatContext } from "@/lib/chat/context";
import { streamChatReply, isGeminiConfigured } from "@/lib/gemini/client";
import { GeminiError, missingKeyError, toGeminiError } from "@/lib/gemini/errors";
import { jsonError, protectedRoute, readJson } from "@/lib/http";
import { extractAndSaveMemories } from "@/lib/memory/extract";
import { maybeSummarizeConversation } from "@/lib/memory/summarize";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface ChatBody {
  conversationId?: string | null;
  message?: string;
  regenerate?: boolean;
}

function makeTitle(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 42 ? `${t.slice(0, 40).trim()}…` : t || "New chat";
}

export const POST = protectedRoute(async (req) => {
  const body = await readJson<ChatBody>(req);
  if (!body) return jsonError("Invalid request.", 400);

  if (!isGeminiConfigured()) {
    const e = missingKeyError();
    return jsonError(e.userMessage, e.httpStatus, { code: e.code });
  }

  const regenerate = body.regenerate === true;
  const text = typeof body.message === "string" ? body.message.trim() : "";

  if (!regenerate) {
    if (!text) return jsonError("Message is empty.", 400);
    if (text.length > CONTEXT.maxUserMessageChars) {
      return jsonError(`Message is too long (max ${CONTEXT.maxUserMessageChars} characters).`, 413);
    }
  }

  // ---- resolve conversation ----
  let conversation = null;
  let isNew = false;
  if (body.conversationId) {
    if (!isUuid(body.conversationId)) return jsonError("Invalid conversation.", 400);
    conversation = await getConversation(body.conversationId);
    if (!conversation) return jsonError("Conversation not found.", 404);
  } else {
    if (regenerate) return jsonError("Nothing to regenerate.", 400);
    conversation = await createConversation(makeTitle(text));
    isNew = true;
  }

  // ---- persist user message / prepare regeneration ----
  let userMessage = null;
  if (regenerate) {
    const last = await getLastMessage(conversation.id);
    if (!last) return jsonError("Nothing to regenerate.", 400);
    if (last.role === "model") {
      await deleteMessage(last.id);
      const prev = await getLastMessage(conversation.id);
      if (!prev || prev.role !== "user") return jsonError("Nothing to regenerate.", 400);
    }
  } else {
    userMessage = await addMessage(conversation.id, "user", text);
  }

  const convId = conversation.id;
  const convSnapshot = conversation;
  const encoder = new TextEncoder();

  // Post-processing (memory extraction + summarisation) runs after the response is delivered.
  let resolvePost!: (fn: (() => Promise<void>) | null) => void;
  const postWork = new Promise<(() => Promise<void>) | null>((r) => (resolvePost = r));
  after(async () => {
    const fn = await postWork;
    if (fn) await fn();
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: Record<string, unknown>) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true; // client went away; keep generating so the reply is still saved
        }
      };

      send({
        type: "meta",
        conversation: {
          id: convId,
          title: convSnapshot.title,
          createdAt: convSnapshot.createdAt,
          updatedAt: convSnapshot.updatedAt,
        },
        isNew,
        userMessage: userMessage
          ? { id: userMessage.id, role: "user", content: userMessage.content, createdAt: userMessage.createdAt }
          : null,
      });

      let post: (() => Promise<void>) | null = null;
      try {
        const ctx = await buildChatContext(convSnapshot);
        if (ctx.contents.length === 0) throw new GeminiError("empty", "Nothing to reply to.", 400);

        let full = "";
        for await (const chunk of streamChatReply({ system: ctx.system, contents: ctx.contents })) {
          full += chunk;
          send({ type: "delta", text: chunk });
        }

        const saved = await addMessage(convId, "model", full.trim());
        send({
          type: "done",
          message: { id: saved.id, role: "model", content: saved.content, createdAt: saved.createdAt },
        });

        const lastUser = [...ctx.turns].reverse().find((t) => t.role === "user")?.content ?? text;
        const memoryEnabled = ctx.profile.memoryEnabled;
        post = async () => {
          if (memoryEnabled) {
            await extractAndSaveMemories({
              conversationId: convId,
              userMessage: lastUser,
              akiraReply: saved.content,
              recentContext: ctx.turns,
            }).catch((e) => console.error("[memory] extraction skipped:", toGeminiError(e).code));
          }
          await maybeSummarizeConversation(convId).catch((e) =>
            console.error("[memory] summarisation skipped:", toGeminiError(e).code),
          );
        };
      } catch (e) {
        const err = e instanceof GeminiError ? e : toGeminiError(e);
        if (!(e instanceof GeminiError)) {
          console.error("[chat] failed:", e instanceof Error ? e.message.slice(0, 200) : "unknown");
        }
        send({ type: "error", code: err.code, message: err.userMessage });
      } finally {
        resolvePost(post);
        if (!closed) {
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
});
