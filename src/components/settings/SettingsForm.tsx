"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { DEFAULT_PROFILE, type Profile } from "@/config/profile";
import { useToast } from "@/components/ui/ToastProvider";
import { api, ClientApiError } from "@/lib/client/api";

const inputCls =
  "w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 text-base outline-none transition focus:border-accent/60 md:text-sm";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-panel/80 p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-xs leading-relaxed text-muted">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

const TIMEZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Australia/Sydney", "UTC"];

export function SettingsForm() {
  const toast = useToast();
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [status, setStatus] = useState<{ geminiConfigured: boolean; model: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    api<{ profile: Profile; status: { geminiConfigured: boolean; model: string } }>("/api/settings")
      .then((d) => {
        setProfile(d.profile);
        setStatus(d.status);
      })
      .catch((e) => toast.error(e instanceof ClientApiError ? e.message : "Couldn't load settings."))
      .finally(() => setLoading(false));
  }, [toast]);

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((p) => ({ ...p, [key]: value }));
    setDirty(true);
  }

  async function save() {
    setSaving(true);
    try {
      const d = await api<{ profile: Profile }>("/api/settings", { method: "PUT", json: profile });
      setProfile(d.profile);
      setDirty(false);
      toast.success("Settings saved.");
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Couldn't save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-3xl bg-panel2" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Section title="Connection" hint="Configured on the server through environment variables. Secrets are never shown here.">
        <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${status?.geminiConfigured ? "bg-emerald-400" : "bg-amber-400"}`} />
            Gemini API: {status?.geminiConfigured ? "configured" : "GEMINI_API_KEY missing"}
          </div>
          <div className="text-muted">
            Model: <span className="font-mono text-ink/90">{status?.model || "—"}</span>
          </div>
        </div>
      </Section>

      <Section title="About her" hint="So Akira knows who it's talking to.">
        <Field label="Her name" htmlFor="partnerName">
          <input id="partnerName" className={inputCls} value={profile.partnerName} maxLength={80} onChange={(e) => set("partnerName", e.target.value)} placeholder="e.g. Riya" />
        </Field>
        <Field label="Nicknames / pet names Kartik uses for her" htmlFor="nick">
          <input id="nick" className={inputCls} value={profile.partnerNicknames} maxLength={200} onChange={(e) => set("partnerNicknames", e.target.value)} placeholder="e.g. babu, pagal" />
        </Field>
      </Section>

      <Section
        title="About Kartik — Akira's personality"
        hint="The more real details you give here, the more Akira sounds like you. Akira treats this as true and won't invent beyond it."
      >
        <Field label="How Kartik talks, jokes, reacts, favourite phrases, interests…" htmlFor="about">
          <textarea
            id="about"
            rows={7}
            maxLength={3000}
            className={`${inputCls} resize-y leading-relaxed`}
            value={profile.aboutKartik}
            onChange={(e) => set("aboutKartik", e.target.value)}
            placeholder={"e.g. Loves anime and late-night chai. Teases by calling her 'pagal'. Says 'chill maar' when she stresses. Big on football. Dry sarcastic humour."}
          />
        </Field>
        <Field label="Extra instructions (optional)" htmlFor="extra">
          <textarea
            id="extra"
            rows={3}
            maxLength={1500}
            className={`${inputCls} resize-y`}
            value={profile.extraInstructions}
            onChange={(e) => set("extraInstructions", e.target.value)}
            placeholder="e.g. Remind her to drink water sometimes. Don't use too many emojis."
          />
        </Field>
      </Section>

      <Section title="Language & time">
        <Field label="Reply language" htmlFor="lang">
          <select id="lang" className={inputCls} value={profile.languageMode} onChange={(e) => set("languageMode", e.target.value as Profile["languageMode"])}>
            <option value="auto">Auto — match how she writes (Hinglish by default)</option>
            <option value="hinglish">Always Hinglish</option>
            <option value="english">Always English</option>
          </select>
        </Field>
        <Field label="Her timezone" htmlFor="tz">
          <input id="tz" list="tzlist" className={inputCls} value={profile.timezone} onChange={(e) => set("timezone", e.target.value)} />
          <datalist id="tzlist">
            {TIMEZONES.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>
      </Section>

      <Section title="Memory">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={profile.memoryEnabled}
            onChange={(e) => set("memoryEnabled", e.target.checked)}
            className="mt-1 h-4 w-4 accent-violet-500"
          />
          <span className="text-sm">
            Learn from conversations
            <span className="mt-0.5 block text-xs text-muted">
              When off, Akira stops saving new memories (existing ones are still used).
            </span>
          </span>
        </label>
        <Link href="/memory" className="inline-block rounded-xl border border-line px-4 py-2 text-sm hover:border-accent/50 hover:bg-accent/10">
          View & manage memories →
        </Link>
      </Section>

      <Section title="Account">
        <button onClick={logout} className="rounded-xl border border-line px-4 py-2 text-sm hover:bg-white/5">
          Sign out of this device
        </button>
      </Section>

      <div className="sticky bottom-4 z-10 flex justify-end">
        <button
          onClick={save}
          disabled={saving || !dirty}
          className="accent-gradient rounded-2xl px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-black/50 transition hover:brightness-110 disabled:opacity-40"
        >
          {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </div>
  );
}
