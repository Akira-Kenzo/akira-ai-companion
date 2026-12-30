import type { Content } from "@google/genai";
import { CONTEXT } from "@/config/env";
import { findRelatedSummaries } from "@/db/repositories/conversations";
import { listMemories } from "@/db/repositories/memories";
import { countMessages, findRelatedUserMessages, listMessagesFrom } from "@/db/repositories/messages";
import { getProfile } from "@/db/repositories/settings";
import { selectRelevantMemories } from "@/lib/memory/retrieve";
import { topKeywords } from "@/lib/memory/text";
import { buildSystemPrompt } from "@/lib/persona/systemPrompt";

type Turn = { role: "user" | "model"; content: string };

/** Gemini wants user-first and works best with merged consecutive same-role turns. */
function toContents(turns: Turn[]): Content[] {
  const merged: Turn[] = [];
  for (const t of turns) {
    const last = merged[merged.length - 1];
    if (last && last.role === t.role) last.content += `\n${t.content}`;
    else merged.push({ ...t });
  }
  while (merged.length && merged[0].role !== "user") merged.shift();
  return merged.map((t) => ({ role: t.role, parts: [{ text: t.content }] }));
}

/**
 * Assemble everything Gemini needs for one turn:
 *  - persona + profile
 *  - relevant long-term memories (not all of them)
 *  - rolling summary of older messages in this chat (short-term compression)
 *  - a bounded window of recent messages
 */
export async function buildChatContext(conversation: { id: string; summary: string; summarizedCount: number }) {
  const [profile, allMemories, total] = await Promise.all([
    getProfile(),
    listMemories(),
    countMessages(conversation.id),
  ]);

  const offset = Math.min(conversation.summarizedCount, total);
  const fresh = await listMessagesFrom(conversation.id, offset, 400);
  const recent = fresh.slice(-CONTEXT.maxRecentMessages);
  const turns: Turn[] = recent.map((m) => ({ role: m.role === "user" ? "user" : "model", content: m.content }));

  // What is being talked about right now → drives memory/past-chat retrieval.
  const queryText = recent
    .slice(-6)
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");

  const memories = selectRelevantMemories(allMemories, queryText);
  const keywords = topKeywords(queryText, 5);
  const [relatedSummaries, relatedSnippets] = await Promise.all([
    findRelatedSummaries(conversation.id, keywords, 2),
    findRelatedUserMessages(conversation.id, keywords, 3),
  ]);

  const system = buildSystemPrompt({
    profile,
    memories,
    conversationSummary: offset > 0 ? conversation.summary : "",
    relatedSummaries,
    relatedSnippets,
  });

  return { system, contents: toContents(turns), turns, profile };
}
