const STOPWORDS = new Set(
  (
    "the and for are but not you your yours with that this have has had was were what when where why how who " +
    "about from they them then than into just like will would could should can cant dont didnt doesnt its im ive " +
    "mai main mein hai hain tha thi the kya kyu kyun kaise kab kaha kahan nahi nahin toh bhi aur woh wo ye yeh " +
    "mera meri mere tum tumhara tumhari tumhare aap hum humara hoon hoga hogi karo kar raha rahi rahe liye se ko ka ki ke " +
    "hota hoti abhi bas bohot bahut thoda sab kuch koi akira kartik"
  ).split(/\s+/),
);

/** Lowercased word tokens (unicode aware), stopwords removed. */
export function tokenize(text: string, minLen = 3): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const out: string[] = [];
  for (const w of words) {
    if (w.length >= minLen && !STOPWORDS.has(w)) out.push(w);
  }
  return out;
}

export function uniqueTokens(text: string): Set<string> {
  return new Set(tokenize(text));
}

/** Jaccard similarity of token sets. */
export function similarity(a: string, b: string): number {
  const A = uniqueTokens(a);
  const B = uniqueTokens(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Top keywords for searching other chats (longest/rarest-ish first). */
export function topKeywords(text: string, max = 5): string[] {
  const uniq = [...uniqueTokens(text)];
  return uniq.sort((a, b) => b.length - a.length).slice(0, max);
}
