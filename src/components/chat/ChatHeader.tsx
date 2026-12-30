"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrainIcon, MenuIcon, MoreIcon, PencilIcon, SettingsIcon, TrashIcon } from "@/components/ui/icons";

interface Props {
  title: string | null;
  online: boolean | null;
  hasConversation: boolean;
  canClear: boolean;
  onOpenSidebar: () => void;
  onRename: () => void;
  onClear: () => void;
}

export function ChatHeader({ title, online, hasConversation, canClear, onOpenSidebar, onRename, onClear }: Props) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const statusText = online === null ? "Connecting…" : online ? "Online · AI" : "Setup needed";
  const dot = online === null ? "bg-muted" : online ? "bg-emerald-400" : "bg-amber-400";

  return (
    <header className="safe-top z-10 flex items-center gap-2 border-b border-line/60 bg-bg/70 px-3 py-2.5 backdrop-blur-xl sm:px-5">
      <button onClick={onOpenSidebar} aria-label="Open conversations" className="rounded-xl p-2 text-muted hover:bg-white/5 hover:text-ink md:hidden">
        <MenuIcon />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="accent-text text-base font-semibold tracking-[0.3em]">AKIRA</h1>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${dot} ${online ? "shadow-[0_0_8px_2px_rgba(52,211,153,0.6)]" : ""}`} />
            {statusText}
          </span>
        </div>
        {title && <p className="mt-0.5 truncate text-xs text-muted">{title}</p>}
      </div>

      <Link href="/memory" aria-label="Memory" title="Memory" className="rounded-xl p-2 text-muted hover:bg-white/5 hover:text-ink">
        <BrainIcon />
      </Link>
      <Link href="/settings" aria-label="Settings" title="Settings" className="rounded-xl p-2 text-muted hover:bg-white/5 hover:text-ink">
        <SettingsIcon />
      </Link>

      <div ref={ref} className="relative">
        <button
          onClick={() => setMenu((m) => !m)}
          aria-label="Chat options"
          aria-expanded={menu}
          disabled={!hasConversation}
          className="rounded-xl p-2 text-muted hover:bg-white/5 hover:text-ink disabled:opacity-30"
        >
          <MoreIcon />
        </button>
        {menu && (
          <div className="absolute right-0 top-full z-20 mt-2 w-48 animate-fade-in overflow-hidden rounded-2xl border border-line bg-panel2 p-1 shadow-2xl">
            <button
              onClick={() => {
                setMenu(false);
                onRename();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5"
            >
              <PencilIcon /> Rename chat
            </button>
            <button
              onClick={() => {
                setMenu(false);
                onClear();
              }}
              disabled={!canClear}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-40"
            >
              <TrashIcon /> Clear chat
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
