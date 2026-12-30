import { and, asc, desc, eq, ne, or, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensureSchema";
import { conversations, messages } from "@/db/schema";
import { escapeLike, touchConversation } from "./conversations";

export type MessageRow = typeof messages.$inferSelect;

export async function listMessages(conversationId: string, limit = 1000) {
  await ensureSchema();
  // newest N, returned oldest-first
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.seq))
    .limit(limit);
  return rows.reverse();
}

export async function countMessages(conversationId: string) {
  await ensureSchema();
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(messages)
    .where(eq(messages.conversationId, conversationId));
  return r?.n ?? 0;
}

/** Messages from `offset` (0-based, oldest first). */
export async function listMessagesFrom(conversationId: string, offset: number, limit = 200) {
  await ensureSchema();
  return db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.seq))
    .offset(offset)
    .limit(limit);
}

export async function addMessage(conversationId: string, role: "user" | "model", content: string) {
  await ensureSchema();
  const [row] = await db.insert(messages).values({ conversationId, role, content }).returning();
  await touchConversation(conversationId);
  return row;
}

export async function getLastMessage(conversationId: string) {
  await ensureSchema();
  const [row] = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.seq))
    .limit(1);
  return row ?? null;
}

export async function deleteMessage(id: string) {
  await db.delete(messages).where(eq(messages.id, id));
}

/** Earlier things *she* said in other chats that mention any keyword. */
export async function findRelatedUserMessages(excludeConversationId: string | null, keywords: string[], limit = 4) {
  await ensureSchema();
  if (keywords.length === 0) return [];
  const kw = keywords.slice(0, 5).map((k) => ilike(messages.content, `%${escapeLike(k)}%`));
  return db
    .select({
      content: messages.content,
      createdAt: messages.createdAt,
      title: conversations.title,
    })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(
      and(
        eq(messages.role, "user"),
        excludeConversationId ? ne(messages.conversationId, excludeConversationId) : sql`true`,
        or(...kw),
      ),
    )
    .orderBy(desc(messages.seq))
    .limit(limit);
}
