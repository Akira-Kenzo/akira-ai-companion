import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensureSchema";
import { appSettings } from "@/db/schema";
import { DEFAULT_PROFILE, type LanguageMode, type Profile } from "@/config/profile";

const PROFILE_KEY = "profile";

export async function getProfile(): Promise<Profile> {
  await ensureSchema();
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, PROFILE_KEY)).limit(1);
  if (!row) return { ...DEFAULT_PROFILE };
  try {
    return sanitizeProfile({ ...DEFAULT_PROFILE, ...JSON.parse(row.value) });
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

const str = (v: unknown, max: number, fallback = "") =>
  typeof v === "string" ? v.trim().slice(0, max) : fallback;

export function sanitizeProfile(input: Partial<Profile>): Profile {
  const lang: LanguageMode =
    input.languageMode === "hinglish" || input.languageMode === "english" ? input.languageMode : "auto";
  let timezone = str(input.timezone, 64, DEFAULT_PROFILE.timezone) || DEFAULT_PROFILE.timezone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    timezone = DEFAULT_PROFILE.timezone;
  }
  return {
    partnerName: str(input.partnerName, 80),
    partnerNicknames: str(input.partnerNicknames, 200),
    aboutKartik: str(input.aboutKartik, 3000),
    extraInstructions: str(input.extraInstructions, 1500),
    languageMode: lang,
    timezone,
    memoryEnabled: input.memoryEnabled !== false,
  };
}

export async function saveProfile(input: Partial<Profile>): Promise<Profile> {
  await ensureSchema();
  const current = await getProfile();
  const next = sanitizeProfile({ ...current, ...input });
  await db
    .insert(appSettings)
    .values({ key: PROFILE_KEY, value: JSON.stringify(next) })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: JSON.stringify(next), updatedAt: new Date() },
    });
  return next;
}
