import { generateBackground } from "@/lib/gemini/client";
import {
  MAX_MEMORIES,
  clampImportance,
  createMemory,
  deleteMemory,
  listMemories,
  normalizeCategory,
  updateMemory,
} from "@/db/repositories/memories";
import { MEMORY_CATEGORY_VALUES } from "@/config/profile";
import { selectRelevantMemories } from "./retrieve";
import { similarity } from "./text";

const EXTRACTOR_SYSTEM = `
You are the long-term memory keeper for "Akira", a personal AI companion chatting with Kartik's girlfriend ("she"/"her").
Read the latest exchange and decide what is worth saving as durable memory.

SAVE only facts that SHE explicitly stated (or explicitly asked you to remember), such as:
personal details (family, friends, job/studies, routines, health she chose to share), relationship info (how things are between them, plans she mentioned), names and nicknames, preferences (likes/dislikes, favourites), important dates (birthdays, anniversaries, exams, trips — keep the exact date wording), inside jokes, important emotional events (what happened and how she felt), and topics she keeps coming back to.

DO NOT save:
- anything you are guessing or inferring; never invent or embellish
- small talk, greetings, one-off passing remarks, momentary moods without a cause
- things only Akira said (Akira is an AI and may be wrong); Akira's lines are context only
- facts that are already in the existing memory list (use "update" instead if she changed/corrected one)

Each memory: ONE short, self-contained sentence in third person ("She ...", or use her name if known), in English, keeping any Hinglish nickname/joke text exactly as she wrote it.
Categories: ${MEMORY_CATEGORY_VALUES.join(", ")}.
Importance 1-5 (5 = names/nicknames, key dates, major emotional or relationship events; 3 = normal; 1 = trivial).

If she asks to forget something, put the matching existing memory id(s) in "forget".
Return ONLY JSON: {"add":[{"category":"...","content":"...","importance":3}],"update":[{"id":"...","content":"...","importance":3}],"forget":["id"]}
Use empty arrays when there is nothing to do. Most exchanges produce NO memories. At most 4 additions.
`.trim();

interface ExtractionResult {
  add?: { category?: string; content?: string; importance?: number }[];
  update?: { id?: string; content?: string; importance?: number }[];
  forget?: string[];
}

function parseJson(text: string): ExtractionResult | null {
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    const v = JSON.parse(cleaned);
    return v && typeof v === "object" ? (v as ExtractionResult) : null;
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as ExtractionResult;
    } catch {
      return null;
    }
  }
}

/**
 * Runs after a reply has been delivered. Failures are non-fatal by design.
 */
export async function extractAndSaveMemories(args: {
  conversationId: string;
  userMessage: string;
  akiraReply: string;
  recentContext: { role: "user" | "model"; content: string }[];
}): Promise<{ added: number; updated: number; forgotten: number }> {
  const existingAll = await listMemories();
  const existing = selectRelevantMemories(existingAll, `${args.userMessage}`, 40);

  const transcript = args.recentContext
    .slice(-4)
    .map((m) => `${m.role === "user" ? "HER" : "AKIRA"}: ${m.content.slice(0, 600)}`)
    .join("\n");

  const prompt = `EXISTING MEMORIES:
${existing.length ? existing.map((m) => `${m.id} | ${m.category} | ${m.content}`).join("\n") : "(none)"}

RECENT CONTEXT:
${transcript || "(none)"}

LATEST EXCHANGE:
HER: ${args.userMessage.slice(0, 1500)}
AKIRA: ${args.akiraReply.slice(0, 800)}`;

  const raw = await generateBackground({ system: EXTRACTOR_SYSTEM, prompt, json: true, maxOutputTokens: 800 });
  const result = parseJson(raw);
  if (!result) return { added: 0, updated: 0, forgotten: 0 };

  const existingById = new Map(existingAll.map((m) => [m.id, m]));
  let added = 0;
  let updated = 0;
  let forgotten = 0;

  for (const u of result.update ?? []) {
    if (!u.id || !existingById.has(u.id) || typeof u.content !== "string" || u.content.trim().length < 3) continue;
    await updateMemory(u.id, { content: u.content, importance: u.importance });
    updated++;
  }

  for (const id of result.forget ?? []) {
    if (typeof id === "string" && existingById.has(id)) {
      await deleteMemory(id);
      forgotten++;
    }
  }

  let count = existingAll.length;
  const knownContents = existingAll.map((m) => m.content);
  for (const a of (result.add ?? []).slice(0, 4)) {
    const content = typeof a.content === "string" ? a.content.trim() : "";
    if (content.length < 6 || content.length > 400) continue;
    if (count >= MAX_MEMORIES) break;
    if (knownContents.some((k) => similarity(k, content) >= 0.7)) continue; // duplicate
    await createMemory({
      category: normalizeCategory(a.category),
      content,
      importance: clampImportance(a.importance),
      source: "auto",
      conversationId: args.conversationId,
    });
    knownContents.push(content);
    count++;
    added++;
  }

  return { added, updated, forgotten };
}
