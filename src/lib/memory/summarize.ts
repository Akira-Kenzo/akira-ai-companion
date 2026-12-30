import { CONTEXT } from "@/config/env";
import { generateBackground } from "@/lib/gemini/client";
import { getConversation, setConversationSummary } from "@/db/repositories/conversations";
import { countMessages, listMessagesFrom } from "@/db/repositories/messages";

const SUMMARY_SYSTEM = `
You compress chat history between "Akira" (an AI companion) and Kartik's girlfriend into a compact memory note.
Merge the PREVIOUS SUMMARY with the NEW MESSAGES into one updated summary (max ~180 words, plain text, third person).
Keep: what was discussed, decisions/plans, facts she shared, her emotional state and its cause, running jokes, and any unresolved thread Akira should follow up on.
Never invent anything that isn't in the text. Drop greetings and filler. Output only the summary.
`.trim();

/**
 * Short-term memory compression. When too many messages sit outside the summary,
 * fold the older ones into the rolling summary so we never resend the whole chat.
 */
export async function maybeSummarizeConversation(conversationId: string): Promise<boolean> {
  const conv = await getConversation(conversationId);
  if (!conv) return false;
  const total = await countMessages(conversationId);
  const already = Math.min(conv.summarizedCount, total);
  if (total - already <= CONTEXT.summarizeThreshold) return false;

  const foldUpTo = total - CONTEXT.keepAfterSummary;
  const chunk = await listMessagesFrom(conversationId, already, foldUpTo - already);
  if (chunk.length === 0) return false;

  const transcript = chunk
    .map((m) => `${m.role === "user" ? "HER" : "AKIRA"}: ${m.content.slice(0, 700)}`)
    .join("\n");

  const summary = (
    await generateBackground({
      system: SUMMARY_SYSTEM,
      prompt: `PREVIOUS SUMMARY:\n${conv.summary || "(none)"}\n\nNEW MESSAGES:\n${transcript}`,
      maxOutputTokens: 700,
    })
  ).trim();

  if (summary.length < 20) return false;
  await setConversationSummary(conversationId, summary.slice(0, 2000), foldUpTo);
  return true;
}
