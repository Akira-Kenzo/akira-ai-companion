"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ConversationDTO } from "@/config/profile";
import { AkiraWordmark } from "@/components/ui/AkiraLogo";
import { BrainIcon, ChatIcon, CloseIcon, LogoutIcon, PencilIcon, PlusIcon, SettingsIcon, TrashIcon } from "@/components/ui/icons";

interface Props {
  conversations: ConversationDTO[];
  activeId: string | null;
  loading: boolean;
  open: boolean;
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onLogout: () => void;
}

function groupLabel(iso: string): string {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 1 && d.toDateString() === new Date().toDateString()) return "Today";
  if (days < 2) return "Yesterday";
  if (days < 7) return "Previous 7 days";
  if (days < 30) return "Previous 30 days";
  return "Older";
}

export function Sidebar({ conversations, activeId, loading, open, onClose, onNew, onSelect, onRename, onDelete, onLogout }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  function commit() {
    if (!editingId) return;
    const t = draft.trim();
    const current = conversations.find((c) => c.id === editingId);
    if (t && current && t !== current.title) onRename(editingId, t);
    setEditingId(null);
  }

  const groups: { label: string; items: ConversationDTO[] }[] = [];
  for (const c of conversations) {
    const label = groupLabel(c.updatedAt);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(c);
    else groups.push({ label, items: [c] });
  }

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm animate-fade-in md:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[84%] max-w-[320px] flex-col border-r border-line bg-panel/95 backdrop-blur-xl transition-transform duration-300 md:static md:z-auto md:w-72 md:max-w-none md:translate-x-0 md:bg-panel/60 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="safe-top flex items-center justify-between px-4 pb-3 pt-4">
          <AkiraWordmark size={30} />
          <button onClick={onClose} aria-label="Close sidebar" className="rounded-lg p-1.5 text-muted hover:bg-white/5 md:hidden">
            <CloseIcon />
          </button>
        </div>

        <div className="px-3 pb-2">
          <button
            onClick={onNew}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-panel2 py-2.5 text-sm font-medium transition hover:border-accent/50 hover:bg-accent/10"
          >
            <PlusIcon width={18} height={18} /> New chat
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2" aria-label="Conversations">
          {loading ? (
            <div className="space-y-2 p-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded-xl bg-panel2" />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted">No chats yet. Say hi to Akira 👋</p>
          ) : (
            groups.map((g) => (
              <div key={g.label} className="mb-3">
                <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-widest text-muted/70">{g.label}</p>
                {g.items.map((c) => {
                  const active = c.id === activeId;
                  return (
                    <div
                      key={c.id}
                      className={`group relative flex items-center rounded-xl transition ${
                        active ? "bg-accent/15 ring-1 ring-accent/30" : "hover:bg-white/5"
                      }`}
                    >
                      {editingId === c.id ? (
                        <input
                          ref={inputRef}
                          value={draft}
                          maxLength={80}
                          onChange={(e) => setDraft(e.target.value)}
                          onBlur={commit}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commit();
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          className="m-1 w-full rounded-lg border border-accent/50 bg-panel3 px-2.5 py-1.5 text-base outline-none md:text-sm"
                          aria-label="Rename conversation"
                        />
                      ) : (
                        <>
                          <button
                            onClick={() => onSelect(c.id)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5 text-left text-sm"
                            aria-current={active ? "page" : undefined}
                          >
                            <ChatIcon className="shrink-0 text-muted" />
                            <span className="truncate">{c.title}</span>
                          </button>
                          <div className="flex shrink-0 pr-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                            <button
                              onClick={() => {
                                setDraft(c.title);
                                setEditingId(c.id);
                              }}
                              aria-label={`Rename ${c.title}`}
                              className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-ink"
                            >
                              <PencilIcon />
                            </button>
                            <button
                              onClick={() => onDelete(c.id)}
                              aria-label={`Delete ${c.title}`}
                              className="rounded-lg p-1.5 text-muted hover:bg-red-500/15 hover:text-red-300"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </nav>

        <div className="safe-bottom space-y-1 border-t border-line p-3">
          <Link href="/memory" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink/90 hover:bg-white/5">
            <BrainIcon width={18} height={18} /> Memory
          </Link>
          <Link href="/settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink/90 hover:bg-white/5">
            <SettingsIcon width={18} height={18} /> Settings
          </Link>
          <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-white/5 hover:text-ink">
            <LogoutIcon width={18} height={18} /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
