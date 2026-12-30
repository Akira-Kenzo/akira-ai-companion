import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error("DATABASE_URL is required");
}

const isLocal = /(localhost|127\.0\.0\.1|\[::1\])/.test(rawUrl);
const sslEnv = process.env.DATABASE_SSL;
const useSsl = sslEnv ? sslEnv === "true" : !isLocal;

/** Remove `sslmode` from the URL so our explicit `ssl` option is authoritative (Supabase/Neon). */
function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.delete("sslmode");
    return u.toString();
  } catch {
    return url;
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __akiraPgPool?: Pool;
};

export const pool =
  globalForDb.__akiraPgPool ??
  new Pool({
    connectionString: useSsl ? normalizeUrl(rawUrl) : rawUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 20_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__akiraPgPool = pool;
}

export const db = drizzle(pool);
