import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensureSchema";
import { memories } from "@/db/schema";
import { MEMORY_CATEGORY_VALUES } from "@/config/profile";

export type MemoryRow = typeof memories.$inferSelect;

export const MAX_MEMORIES = 500;

export function normalizeCategory(c: unknown): string {
  return typeof c === "string" && MEMORY_CATEGORY_VALUES.includes(c) ? c : "other";
}

export function clampImportance(n: unknown): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(5, Math.max(1, v)) : 3;
}

export async function listMemories() {
  await ensureSchema();
  return db.select().from(memories).orderBy(desc(memories.importance), desc(memories.updatedAt)).limit(MAX_MEMORIES);
}

export async function createMemory(input: {
  category: string;
  content: string;
  importance?: number;
  source?: "auto" | "manual";
  conversationId?: string | null;
}) {
  await ensureSchema();
  const [row] = await db
    .insert(memories)
    .values({
      category: normalizeCategory(input.category),
      content: input.content.trim().slice(0, 600),
      importance: clampImportance(input.importance ?? 3),
      source: input.source ?? "auto",
      conversationId: input.conversationId ?? null,
    })
    .returning();
  return row;
}

export async function updateMemory(
  id: string,
  patch: { category?: string; content?: string; importance?: number },
) {
  await ensureSchema();
  const set: Partial<typeof memories.$inferInsert> = { updatedAt: new Date() };
  if (patch.category !== undefined) set.category = normalizeCategory(patch.category);
  if (patch.content !== undefined) set.content = patch.content.trim().slice(0, 600);
  if (patch.importance !== undefined) set.importance = clampImportance(patch.importance);
  const [row] = await db.update(memories).set(set).where(eq(memories.id, id)).returning();
  return row ?? null;
}

export async function deleteMemory(id: string) {
  await ensureSchema();
  await db.delete(memories).where(eq(memories.id, id));
}

export async function deleteAllMemories() {
  await ensureSchema();
  await db.delete(memories);
}
