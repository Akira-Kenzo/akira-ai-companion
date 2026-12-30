import { CONTEXT } from "@/config/env";
import type { MemoryRow } from "@/db/repositories/memories";
import { uniqueTokens } from "./text";

/**
 * Picks the memories worth sending to Gemini for this turn (instead of dumping everything):
 *  1. "core" memories (importance 5: names, key dates, major events) — capped
 *  2. memories that overlap with what's being discussed right now
 *  3. remaining slots filled by importance + recency
 */
export function selectRelevantMemories(all: MemoryRow[], queryText: string, max: number = CONTEXT.maxMemoriesInPrompt): MemoryRow[] {
  if (all.length <= max) return all;

  const query = uniqueTokens(queryText);
  const now = Date.now();

  const scored = all.map((m) => {
    const tokens = uniqueTokens(`${m.content} ${m.category}`);
    let overlap = 0;
    for (const t of tokens) if (query.has(t)) overlap++;
    const ageDays = (now - m.updatedAt.getTime()) / 86_400_000;
    const recency = Math.max(0, 1 - ageDays / 90); // 0..1 over ~3 months
    return { m, overlap, score: overlap * 3 + m.importance + recency };
  });

  const chosen = new Map<string, MemoryRow>();
  const coreCap = Math.floor(max / 2);

  scored
    .filter((s) => s.m.importance >= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, coreCap)
    .forEach((s) => chosen.set(s.m.id, s.m));

  scored
    .filter((s) => s.overlap > 0)
    .sort((a, b) => b.score - a.score)
    .forEach((s) => {
      if (chosen.size < max) chosen.set(s.m.id, s.m);
    });

  scored
    .sort((a, b) => b.score - a.score)
    .forEach((s) => {
      if (chosen.size < max) chosen.set(s.m.id, s.m);
    });

  return [...chosen.values()];
}
