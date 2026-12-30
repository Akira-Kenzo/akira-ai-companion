import { cookies } from "next/headers";
import { checkPasscode, loginLockRemainingSeconds, recordLoginFailure, recordLoginSuccess } from "@/lib/auth/passcode";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, createSessionToken, isAuthConfigured } from "@/lib/auth/session";
import { clientIp, jsonError, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isAuthConfigured()) {
    return jsonError(
      "Server is not configured: set ACCESS_PASSCODE in your environment variables (see README).",
      503,
      { code: "auth_not_configured" },
    );
  }
  const ip = clientIp(req);
  const lock = loginLockRemainingSeconds(ip);
  if (lock > 0) {
    return jsonError(`Too many attempts. Try again in ${Math.ceil(lock / 60)} min.`, 429, { code: "locked" });
  }

  const body = await readJson<{ passcode?: string }>(req);
  const passcode = typeof body?.passcode === "string" ? body.passcode : "";
  if (!passcode || passcode.length > 200 || !checkPasscode(passcode)) {
    recordLoginFailure(ip);
    return jsonError("Wrong passcode.", 401, { code: "wrong_passcode" });
  }

  recordLoginSuccess(ip);
  const token = await createSessionToken();
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && req.headers.get("x-forwarded-proto") !== "http",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return Response.json({ ok: true });
}
