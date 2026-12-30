"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationDTO, MessageDTO } from "@/config/profile";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RenameDialog } from "@/components/ui/RenameDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { api, ClientApiError, streamChat } from "@/lib/client/api";
import { ChatHeader } from "./ChatHeader";
import { ChatInput } from "./ChatInput";
import { MessageList } from "./MessageList";
import { Sidebar } from "./Sidebar";
import type { UiMessage } from "./types";

type Status = { geminiConfigured: boolean; model: string } | null;

function readIdFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get("c");
}

function setUrl(id: string | null, mode: "push" | "replace") {
  const url = id ? `/?c=${id}` : "/";
  if (window.location.pathname + window.location.search === url) return;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

export function ChatApp() {
  const toast = useToast();
  const [conversations, setConversations] = useState<ConversationDTO[]>([]);
  const [convLoading, setConvLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [confirm, setConfirm] = useState<{ type: "delete" | "clear"; id: string } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);

  const activeRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const loadSeq = useRef(0);

  const setActive = useCallback((id: string | null) => {
    activeRef.current = id;
    setActiveId(id);
  }, []);

  /* ---------- loading ---------- */
  const refreshConversations = useCallback(async () => {
    try {
      const d = await api<{ conversations: ConversationDTO[] }>("/api/conversations");
      setConversations(d.conversations);
    } catch (e) {
      if (e instanceof ClientApiError && e.status !== 401) toast.error(e.message);
    } finally {
      setConvLoading(false);
    }
  }, [toast]);

  const openConversation = useCallback(
    async (id: string | null, mode: "push" | "replace" | "none" = "push") => {
      // leaving a chat mid-reply: stop listening (the server still finishes & saves the reply)
      abortRef.current?.abort();
      busyRef.current = false;
      setBusy(false);

      const seq = ++loadSeq.current;
      setActive(id);
      if (mode !== "none") setUrl(id, mode);
      setSidebarOpen(false);

      if (!id) {
        setMessages([]);
        setLoadingMessages(false);
        return;
      }
      setMessages([]);
      setLoadingMessages(true);
      try {
        const d = await api<{ messages: MessageDTO[] }>(`/api/conversations/${id}/messages`);
        if (seq !== loadSeq.current) return;
        setMessages(d.messages);
      } catch (e) {
        if (seq !== loadSeq.current) return;
        if (e instanceof ClientApiError && e.status === 404) {
          toast.error("That chat no longer exists.");
          setActive(null);
          setUrl(null, "replace");
        } else if (e instanceof ClientApiError) toast.error(e.message);
      } finally {
        if (seq === loadSeq.current) setLoadingMessages(false);
      }
    },
    [setActive, toast],
  );

  useEffect(() => {
    void refreshConversations();
    api<{ status: NonNullable<Status> }>("/api/settings")
      .then((d) => setStatus(d.status))
      .catch(() => setStatus({ geminiConfigured: false, model: "" }));
    const initial = readIdFromUrl();
    if (initial) void openConversation(initial, "none");
    const onPop = () => void openConversation(readIdFromUrl(), "none");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- sending ---------- */
  const generate = useCallback(
    async (opts: { text?: string; regenerate?: boolean }) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      const ac = new AbortController();
      abortRef.current = ac;

      const stamp = Date.now();
      const userTempId = `tmp-u-${stamp}`;
      const aiId = `tmp-a-${stamp}`;
      const nowIso = new Date().toISOString();
      let userSaved = false;
      let finished = false;

      setMessages((prev) => {
        const base = opts.regenerate && prev[prev.length - 1]?.role === "model" ? prev.slice(0, -1) : prev;
        const next = [...base];
        if (opts.text) next.push({ id: userTempId, role: "user", content: opts.text, createdAt: nowIso });
        next.push({ id: aiId, role: "model", content: "", createdAt: nowIso, status: "streaming" });
        return next;
      });

      const fail = (message: string) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiId
              ? { ...m, status: "error", content: "", errorText: message, retryText: !userSaved ? opts.text : undefined }
              : m,
          ),
        );
      };

      try {
        for await (const ev of streamChat(
          { conversationId: activeRef.current, message: opts.text, regenerate: opts.regenerate },
          ac.signal,
        )) {
          if (ac.signal.aborted) return;
          if (ev.type === "meta") {
            userSaved = Boolean(ev.userMessage) || userSaved;
            if (activeRef.current !== ev.conversation.id) {
              setActive(ev.conversation.id);
              setUrl(ev.conversation.id, "replace");
            }
            setConversations((prev) => [ev.conversation, ...prev.filter((c) => c.id !== ev.conversation.id)]);
            const saved = ev.userMessage;
            if (saved) {
              setMessages((prev) =>
                prev.map((m) => (m.id === userTempId ? { ...m, id: saved.id, createdAt: saved.createdAt } : m)),
              );
            }
          } else if (ev.type === "delta") {
            setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, content: m.content + ev.text } : m)));
          } else if (ev.type === "done") {
            finished = true;
            setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...ev.message } : m)));
            setConversations((prev) => {
              const cur = prev.find((c) => c.id === activeRef.current);
              if (!cur) return prev;
              return [{ ...cur, updatedAt: new Date().toISOString() }, ...prev.filter((c) => c.id !== cur.id)];
            });
          } else if (ev.type === "error") {
            finished = true;
            fail(ev.message);
            if (ev.code === "rate_limited" || ev.code === "network" || ev.code === "overloaded") toast.error(ev.message);
          }
        }
        if (!finished && !ac.signal.aborted) {
          fail("The connection dropped while Akira was replying.");
        }
      } catch (e) {
        if (ac.signal.aborted) return;
        const msg = e instanceof ClientApiError ? e.message : "Something went wrong. Please try again.";
        fail(msg);
        toast.error(msg);
      } finally {
        if (abortRef.current === ac) {
          busyRef.current = false;
          setBusy(false);
        }
      }
    },
    [setActive, toast],
  );

  const handleSend = useCallback((text: string) => void generate({ text }), [generate]);
  const handleRegenerate = useCallback(() => void generate({ regenerate: true }), [generate]);

  const handleRetry = useCallback(() => {
    const last = messages[messages.length - 1];
    if (last?.status === "error" && last.retryText) {
      const text = last.retryText;
      // the user bubble never reached the server → drop both and resend
      setMessages((prev) => prev.slice(0, -2));
      void generate({ text });
    } else {
      void generate({ regenerate: true });
    }
  }, [messages, generate]);

  /* ---------- conversation actions ---------- */
  const handleRename = useCallback(
    async (id: string, title: string) => {
      const prev = conversations;
      setConversations((cs) => cs.map((c) => (c.id === id ? { ...c, title } : c)));
      try {
        await api(`/api/conversations/${id}`, { method: "PATCH", json: { title } });
      } catch (e) {
        setConversations(prev);
        toast.error(e instanceof ClientApiError ? e.message : "Couldn't rename chat.");
      }
    },
    [conversations, toast],
  );

  const runConfirm = useCallback(async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      if (confirm.type === "delete") {
        await api(`/api/conversations/${confirm.id}`, { method: "DELETE" });
        setConversations((cs) => cs.filter((c) => c.id !== confirm.id));
        if (activeRef.current === confirm.id) await openConversation(null, "replace");
        toast.success("Chat deleted.");
      } else {
        await api(`/api/conversations/${confirm.id}/messages`, { method: "DELETE" });
        if (activeRef.current === confirm.id) setMessages([]);
        toast.success("Chat cleared.");
      }
      setConfirm(null);
    } catch (e) {
      toast.error(e instanceof ClientApiError ? e.message : "That didn't work. Try again.");
    } finally {
      setConfirmBusy(false);
    }
  }, [confirm, openConversation, toast]);

  const handleLogout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }, []);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  return (
    <div className="ambient flex h-dvh overflow-hidden">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        loading={convLoading}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNew={() => void openConversation(null, "push")}
        onSelect={(id) => void openConversation(id, "push")}
        onRename={handleRename}
        onDelete={(id) => setConfirm({ type: "delete", id })}
        onLogout={handleLogout}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <ChatHeader
          title={active?.title ?? null}
          online={status ? status.geminiConfigured : null}
          hasConversation={Boolean(activeId)}
          canClear={messages.length > 0 && !busy}
          onOpenSidebar={() => setSidebarOpen(true)}
          onRename={() => setRenameOpen(true)}
          onClear={() => activeId && setConfirm({ type: "clear", id: activeId })}
        />

        {status && !status.geminiConfigured && (
          <div className="border-b border-amber-500/20 bg-amber-950/30 px-4 py-2 text-center text-xs text-amber-200">
            Gemini isn&apos;t configured on the server. Set <code className="rounded bg-black/40 px-1">GEMINI_API_KEY</code> and
            restart to start chatting.
          </div>
        )}

        <MessageList
          messages={messages}
          loading={loadingMessages}
          busy={busy}
          conversationKey={activeId}
          onRegenerate={handleRegenerate}
          onRetry={handleRetry}
          onStarter={handleSend}
        />

        <ChatInput busy={busy} focusKey={activeId} onSend={handleSend} />
      </main>

      <ConfirmDialog
        open={confirm !== null}
        danger
        busy={confirmBusy}
        title={confirm?.type === "delete" ? "Delete this chat?" : "Clear this chat?"}
        message={
          confirm?.type === "delete"
            ? "The whole conversation will be permanently deleted. Memories Akira saved from it will stay (you can manage them in Memory)."
            : "All messages in this chat will be removed. Memories Akira saved stay untouched."
        }
        confirmLabel={confirm?.type === "delete" ? "Delete" : "Clear chat"}
        onConfirm={runConfirm}
        onCancel={() => !confirmBusy && setConfirm(null)}
      />

      <RenameDialog
        open={renameOpen}
        initial={active?.title ?? ""}
        onCancel={() => setRenameOpen(false)}
        onSave={(t) => {
          if (activeId) void handleRename(activeId, t);
          setRenameOpen(false);
        }}
      />
    </div>
  );
}
