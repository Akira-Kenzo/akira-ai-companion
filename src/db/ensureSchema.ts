import { pool } from "@/db";

/**
 * Idempotent schema bootstrap. Keeps first-time deployments (Vercel + Supabase)
 * zero-config: tables are created on first use if they do not exist.
 * `src/db/schema.ts` remains the source of truth for Drizzle (`drizzle-kit push` also works).
 */
const DDL = `
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'New chat',
  summary text NOT NULL DEFAULT '',
  summarized_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigserial NOT NULL,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conversation_seq_idx ON messages (conversation_id, seq);
CREATE TABLE IF NOT EXISTS memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL DEFAULT 'other',
  content text NOT NULL,
  importance integer NOT NULL DEFAULT 3,
  source text NOT NULL DEFAULT 'auto',
  conversation_id uuid REFERENCES conversations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
`;

const g = globalThis as typeof globalThis & { __akiraSchemaReady?: Promise<void> };

async function run() {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(727472)");
    try {
      await client.query(DDL);
    } finally {
      await client.query("SELECT pg_advisory_unlock(727472)");
    }
  } finally {
    client.release();
  }
}

export function ensureSchema(): Promise<void> {
  if (!g.__akiraSchemaReady) {
    g.__akiraSchemaReady = run().catch((e) => {
      g.__akiraSchemaReady = undefined;
      throw e;
    });
  }
  return g.__akiraSchemaReady;
}
