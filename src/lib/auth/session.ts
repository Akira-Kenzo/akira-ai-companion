import { SignJWT, jwtVerify } from "jose";
import { createHash } from "node:crypto";

export const SESSION_COOKIE = "akira_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSecret(): Uint8Array | null {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return new TextEncoder().encode(explicit);
  const passcode = process.env.ACCESS_PASSCODE?.trim();
  if (!passcode) return null;
  // Derived fallback so a missing SESSION_SECRET never means "no security".
  return new TextEncoder().encode(createHash("sha256").update(`akira-session:${passcode}`).digest("hex"));
}

export function isAuthConfigured(): boolean {
  return Boolean(process.env.ACCESS_PASSCODE?.trim());
}

export async function createSessionToken(): Promise<string> {
  const secret = getSecret();
  if (!secret) throw new Error("ACCESS_PASSCODE is not configured");
  return new SignJWT({ sub: "akira-user" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secret);
}

export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const secret = getSecret();
  if (!secret) return false;
  try {
    await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}
