"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MEMORY_CATEGORIES, categoryLabel, type MemoryDTO } from "@/config/profile";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PencilIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/ToastProvider";
import { api, ClientApiError } from "@/lib/client/api";

const inputCls =
  "w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-base outline-none transition focus:border-accent/60 md:text-sm";

function Stars({ n }: { n: number }) {
  return (
    <span className="text-[11px] tracking-tighter text-accent" title={`Importance ${n}/5`} aria-label={`Importance ${n} of 5`}>
      {"★".repeat(n)}
      <span className="text-white/15">{"★".repeat(5 - n)}</span>
    </span>
  );
}

interface FormState {
  category: string;
  content: string;
  importance: number;
}
const EMPTY: FormState = { category: "personal", content: "", importance: 3 };

function MemoryForm({
  initial,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  initial: FormState;
  submitLabel: string;
  busy: boolean;
  onSubmit: (v: FormState) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (v.content.trim().length >= 2) onSubmit(v);
      }}
      className="space-y-3"
    >
      <textarea
        value={v.content}
        onChange={(e) => setV({ ...v, content: e.target.value })}
        rows={2}
        maxLength={600}
        autoFocus
        placeholder="e.g. Her birthday is on 14 March"
        aria-label="Memory text"
        className={`${inputCls} resize-none`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={v.category}
          onChange={(e) => setV({ ...v, category: e.target.value })}
          aria-label="Category"
          className={`${inputCls} !w-auto`}
        >
          {MEMORY_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={v.importance}
          onChange={(e) => setV({ ...v, importance: Number(e.target.value) })}
          aria-label="Importance"
          className={`${inputCls} !w-auto`}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              Importance {n}
              {n === 5 ? " (always remembered)" : ""}
            </option>
          ))}
        </select>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-line px-3.5 py-2 text-sm hover:bg-white/5">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || v.content.trim().length < 2}
            className="accent-gradient rounded-xl px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? "Saving…" : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

export function MemoryManager() {
  const toast = useToast();
  const [items, setItems] = useState<MemoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [wipeOpen, setWipeOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ memories: MemoryDTO[] }>("/api/memories");
      setItems(d.memories);
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Couldn't load memories.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((m) => (filter === "all" || m.category === filter) && (!q || m.content.toLowerCase().includes(q)));
  }, [items, filter, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const m of items) c[m.category] = (c[m.category] ?? 0) + 1;
    return c;
  }, [items]);

  async function add(v: FormState) {
    setBusy(true);
    try {
      const d = await api<{ memory: MemoryDTO }>("/api/memories", { method: "POST", json: v });
      setItems((prev) => [d.memory, ...prev]);
      setAdding(false);
      toast.success("Saved to memory.");
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  }

  async function save(id: string, v: FormState) {
    setBusy(true);
    try {
      const d = await api<{ memory: MemoryDTO }>(`/api/memories/${id}`, { method: "PATCH", json: v });
      setItems((prev) => prev.map((m) => (m.id === id ? d.memory : m)));
      setEditingId(null);
      toast.success("Memory updated.");
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Couldn't update.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteId) return;
    setBusy(true);
    try {
      await api(`/api/memories/${deleteId}`, { method: "DELETE" });
      setItems((prev) => prev.filter((m) => m.id !== deleteId));
      setDeleteId(null);
      toast.success("Memory deleted.");
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Couldn't delete.");
    } finally {
      setBusy(false);
    }
  }

  async function wipe() {
    setBusy(true);
    try {
      await api("/api/memories?all=true", { method: "DELETE" });
      setItems([]);
      setWipeOpen(false);
      toast.success("All memories deleted.");
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "Couldn't delete.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="rounded-2xl border border-line bg-panel/70 p-4 text-sm leading-relaxed text-muted">
        Akira learns durable facts from your chats and saves them here. Only what you actually said is saved — nothing is invented.
        Edit or delete anything that&apos;s wrong, or add things you want Akira to know.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search memories…"
          aria-label="Search memories"
          className={`${inputCls} min-w-0 flex-1`}
        />
        <button
          onClick={() => {
            setAdding(true);
            setEditingId(null);
          }}
          className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-white"
        >
          <PlusIcon width={16} height={16} /> Add
        </button>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {[{ value: "all", label: "All" }, ...MEMORY_CATEGORIES].map((c) => {
          const n = c.value === "all" ? items.length : (counts[c.value] ?? 0);
          if (c.value !== "all" && n === 0 && filter !== c.value) return null;
          const on = filter === c.value;
          return (
            <button
              key={c.value}
              onClick={() => setFilter(c.value)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs transition ${
                on ? "border-accent/60 bg-accent/20 text-ink" : "border-line text-muted hover:text-ink"
              }`}
            >
              {c.label} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      {adding && (
        <div className="animate-fade-in rounded-2xl border border-accent/30 bg-panel p-4">
          <MemoryForm initial={EMPTY} submitLabel="Save memory" busy={busy} onSubmit={add} onCancel={() => setAdding(false)} />
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-panel2" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line py-14 text-center text-sm text-muted">
          {items.length === 0
            ? "Nothing saved yet. Chat with Akira and the important stuff will show up here."
            : "No memories match your search."}
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((m) => (
            <li key={m.id} className="animate-fade-in rounded-2xl border border-line bg-panel p-4">
              {editingId === m.id ? (
                <MemoryForm
                  initial={{ category: m.category, content: m.content, importance: m.importance }}
                  submitLabel="Update"
                  busy={busy}
                  onSubmit={(v) => save(m.id, v)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed [overflow-wrap:anywhere]">{m.content}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-accent">{categoryLabel(m.category)}</span>
                      <Stars n={m.importance} />
                      <span>{m.source === "manual" ? "Added by you" : "Learned by Akira"}</span>
                      <span>{new Date(m.updatedAt).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0">
                    <button
                      onClick={() => {
                        setEditingId(m.id);
                        setAdding(false);
                      }}
                      aria-label="Edit memory"
                      className="rounded-lg p-2 text-muted hover:bg-white/10 hover:text-ink"
                    >
                      <PencilIcon />
                    </button>
                    <button
                      onClick={() => setDeleteId(m.id)}
                      aria-label="Delete memory"
                      className="rounded-lg p-2 text-muted hover:bg-red-500/15 hover:text-red-300"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <div className="pt-4 text-center">
          <button onClick={() => setWipeOpen(true)} className="text-xs text-red-300/80 underline-offset-4 hover:underline">
            Delete all memories
          </button>
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        danger
        busy={busy}
        title="Delete this memory?"
        message="Akira will no longer know this."
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => setDeleteId(null)}
      />
      <ConfirmDialog
        open={wipeOpen}
        danger
        busy={busy}
        title="Delete ALL memories?"
        message={`This permanently erases all ${items.length} saved memories. Chat history is not affected.`}
        confirmLabel="Delete everything"
        onConfirm={wipe}
        onCancel={() => setWipeOpen(false)}
      />
    </div>
  );
}
