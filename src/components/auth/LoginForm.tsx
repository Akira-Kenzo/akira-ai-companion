"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AkiraMark } from "@/components/ui/AkiraLogo";
import { api, ClientApiError } from "@/lib/client/api";

export function LoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !passcode) return;
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", json: { passcode } });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="ambient grid min-h-dvh place-items-center px-5">
      <div className="w-full max-w-sm animate-msg-in">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="animate-float rounded-3xl shadow-[0_0_60px_-10px_rgba(139,92,246,0.55)]">
            <AkiraMark size={72} />
          </div>
          <h1 className="accent-text mt-6 text-3xl font-semibold tracking-[0.4em]">AKIRA</h1>
          <p className="mt-3 text-sm text-muted">Your personal AI. Private, just for you two.</p>
        </div>

        <form onSubmit={submit} className="rounded-3xl border border-line bg-panel/80 p-6 shadow-2xl backdrop-blur">
          {!configured && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-950/40 p-3 text-sm text-amber-200">
              Server setup needed: <code className="rounded bg-black/40 px-1">ACCESS_PASSCODE</code> isn&apos;t set. Add it to
              your environment variables and restart.
            </div>
          )}
          <label htmlFor="passcode" className="mb-2 block text-xs font-medium uppercase tracking-widest text-muted">
            Passcode
          </label>
          <input
            id="passcode"
            type="password"
            autoFocus
            autoComplete="current-password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter your passcode"
            className="w-full rounded-2xl border border-line bg-panel2 px-4 py-3 text-base outline-none transition placeholder:text-muted/60 focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
          />
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !passcode || !configured}
            className="accent-gradient mt-5 w-full rounded-2xl py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Checking…" : "Enter"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-muted/70">Stays signed in on this device for 30 days.</p>
      </div>
    </main>
  );
}
