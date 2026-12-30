import { bigserial, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Conversations (chat threads). `summary` + `summarizedCount` implement the
 * rolling short-term memory compression: the first `summarizedCount` messages
 * are represented by `summary` instead of being re-sent to Gemini.
 */
export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull().default("New chat"),
  summary: text("summary").notNull().default(""),
  summarizedCount: integer("summarized_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigserial("seq", { mode: "number" }).notNull(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // "user" | "model"
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("messages_conversation_seq_idx").on(t.conversationId, t.seq)],
);

/** Long-term memory: durable facts Akira knows about her / the relationship. */
export const memories = pgTable("memories", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: text("category").notNull().default("other"),
  content: text("content").notNull(),
  importance: integer("importance").notNull().default(3),
  source: text("source").notNull().default("auto"), // "auto" | "manual"
  conversationId: uuid("conversation_id").references(() => conversations.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
