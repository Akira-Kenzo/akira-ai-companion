/** Shared (client + server safe) types and constants. */

export type LanguageMode = "auto" | "hinglish" | "english";

export interface Profile {
  /** Her name, as Akira should know it. */
  partnerName: string;
  /** Pet names / nicknames Kartik uses for her (comma separated). */
  partnerNicknames: string;
  /** Owner-provided notes on Kartik's personality, humour, favourite phrases etc. */
  aboutKartik: string;
  /** Extra behaviour instructions. */
  extraInstructions: string;
  languageMode: LanguageMode;
  timezone: string;
  /** If false, Akira will not auto-save new memories (existing ones are still used). */
  memoryEnabled: boolean;
}

export const DEFAULT_PROFILE: Profile = {
  partnerName: "",
  partnerNicknames: "",
  aboutKartik: "",
  extraInstructions: "",
  languageMode: "auto",
  timezone: "Asia/Kolkata",
  memoryEnabled: true,
};

export const MEMORY_CATEGORIES = [
  { value: "personal", label: "Personal details" },
  { value: "relationship", label: "Relationship" },
  { value: "nickname", label: "Names & nicknames" },
  { value: "preference", label: "Preferences" },
  { value: "date", label: "Important dates" },
  { value: "inside_joke", label: "Inside jokes" },
  { value: "emotional", label: "Emotional moments" },
  { value: "topic", label: "Frequent topics" },
  { value: "other", label: "Other" },
] as const;

export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number]["value"];

export const MEMORY_CATEGORY_VALUES: string[] = MEMORY_CATEGORIES.map((c) => c.value);

export function categoryLabel(value: string): string {
  return MEMORY_CATEGORIES.find((c) => c.value === value)?.label ?? "Other";
}

/** Shapes returned by the API. */
export interface ConversationDTO {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDTO {
  id: string;
  role: "user" | "model";
  content: string;
  createdAt: string;
}

export interface MemoryDTO {
  id: string;
  category: string;
  content: string;
  importance: number;
  source: string;
  createdAt: string;
  updatedAt: string;
}
