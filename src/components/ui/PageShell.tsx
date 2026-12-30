import Link from "next/link";
import type { ReactNode } from "react";
import { AkiraMark } from "./AkiraLogo";
import { ArrowLeftIcon } from "./icons";

export function PageShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="ambient min-h-dvh">
      <header className="safe-top sticky top-0 z-20 border-b border-line/60 bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link href="/" aria-label="Back to chat" className="rounded-xl p-2 text-muted hover:bg-white/5 hover:text-ink">
            <ArrowLeftIcon />
          </Link>
          <AkiraMark size={28} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
          </div>
          {actions}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-16">{children}</main>
    </div>
  );
}
