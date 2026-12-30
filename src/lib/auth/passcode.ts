import { createHash, timingSafeEqual } from "node:crypto";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Constant-time passcode comparison. */
export function checkPasscode(input: string): boolean {
  const expected = process.env.ACCESS_PASSCODE?.trim();
  if (!expected) return false;
  return timingSafeEqual(sha(input), sha(expected));
}

/* ---- tiny in-memory brute-force limiter (per server instance) ---- */
interface Attempt {
  fails: number;
  lockedUntil: number;
}
const g = globalThis as typeof globalThis & { __akiraLoginAttempts?: Map<string, Attempt> };
const attempts = (g.__akiraLoginAttempts ??= new Map<string, Attempt>());

const MAX_FAILS = 6;
const LOCK_MS = 10 * 60 * 1000;

export function loginLockRemainingSeconds(ip: string): number {
  const a = attempts.get(ip);
  if (!a) return 0;
  const left = a.lockedUntil - Date.now();
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

export function recordLoginFailure(ip: string) {
  const a = attempts.get(ip) ?? { fails: 0, lockedUntil: 0 };
  if (a.lockedUntil && a.lockedUntil < Date.now()) {
    a.fails = 0;
    a.lockedUntil = 0;
  }
  a.fails += 1;
  if (a.fails >= MAX_FAILS) {
    a.lockedUntil = Date.now() + LOCK_MS;
    a.fails = 0;
  }
  attempts.set(ip, a);
}

export function recordLoginSuccess(ip: string) {
  attempts.delete(ip);
}
