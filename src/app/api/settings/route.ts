import { getGeminiModel } from "@/config/env";
import { getProfile, saveProfile } from "@/db/repositories/settings";
import { isGeminiConfigured } from "@/lib/gemini/client";
import { jsonError, protectedRoute, readJson } from "@/lib/http";
import type { Profile } from "@/config/profile";

export const dynamic = "force-dynamic";

export const GET = protectedRoute(async () => {
  return Response.json({
    profile: await getProfile(),
    status: { geminiConfigured: isGeminiConfigured(), model: getGeminiModel() },
  });
});

export const PUT = protectedRoute(async (req) => {
  const body = await readJson<Partial<Profile>>(req);
  if (!body) return jsonError("Invalid request.", 400);
  return Response.json({ profile: await saveProfile(body) });
});
