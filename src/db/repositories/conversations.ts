import { desc, eq, ne, and, or, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensureSchema";
import { conversations, messages } from "@/db/schema";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

export async function listConversations() {
  await ensureSchema();
  return db
    .select({
      id: conversations.id,
      title: conversations.title,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .orderBy(desc(conversations.updatedAt))
    .limit(300);
}

export async function getConversation(id: string) {
  await ensureSchema();
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  return row ?? null;
}

export async function createConversation(title = "New chat") {
  await ensureSchema();
  const [row] = await db.insert(conversations).values({ title }).returning();
  return row;
}

export async function renameConversation(id: string, title: string) {
  await ensureSchema();
  const [row] = await db
    .update(conversations)
    .set({ title })
    .where(eq(conversations.id, id))
    .returning();
  return row ?? null;
}

export async function deleteConversation(id: string) {
  await ensureSchema();
  await db.delete(conversations).where(eq(conversations.id, id));
}

export async function touchConversation(id: string) {
  await db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, id));
}

export async function setConversationSummary(id: string, summary: string, summarizedCount: number) {
  await db
    .update(conversations)
    .set({ summary, summarizedCount })
    .where(eq(conversations.id, id));
}

/** Remove all messages and the rolling summary (keeps the conversation itself). */
export async function clearConversation(id: string) {
  await ensureSchema();
  await db.delete(messages).where(eq(messages.conversationId, id));
  await db.update(conversations).set({ summary: "", summarizedCount: 0 }).where(eq(conversations.id, id));
}

/** Summaries from *other* conversations that mention any of the keywords. */
export async function findRelatedSummaries(excludeId: string | null, keywords: string[], limit = 2) {
  await ensureSchema();
  if (keywords.length === 0) return [];
  const kw = keywords.slice(0, 6).map((k) => ilike(conversations.summary, `%${escapeLike(k)}%`));
  const rows = await db
    .select({ title: conversations.title, summary: conversations.summary, updatedAt: conversations.updatedAt })
    .from(conversations)
    .where(
      and(
        excludeId ? ne(conversations.id, excludeId) : sql`true`,
        sql`length(${conversations.summary}) > 0`,
        or(...kw),
      ),
    )
    .orderBy(desc(conversations.updatedAt))
    .limit(limit);
  return rows;
}

export function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}
