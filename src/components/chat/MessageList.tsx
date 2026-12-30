"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AkiraMark } from "@/components/ui/AkiraLogo";
import { MessageBubble } from "./MessageBubble";
import type { UiMessage } from "./types";

const GREETING = "Heyyy! I'm Akira. Sooo, what's going on? ❤️";
const STARTERS = ["Bore ho rahi hoon 😩", "Mujhe kuch batana hai", "Ek joke sunao", "Aaj ka din kaisa tha tumhara?"];

interface Props {
  messages: UiMessage[];
  loading: boolean;
  busy: boolean;
  conversationKey: string | null;
  onRegenerate: () => void;
  onRetry: () => void;
  onStarter: (text: string) => void;
}

export function MessageList({ messages, loading, busy, conversationKey, onRegenerate, onRetry, onStarter }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const [showJump, setShowJump] = useState(false);

  const scrollToEnd = useCallback((smooth = true) => {
    endRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
  }, []);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    stickRef.current = near;
    setShowJump(!near);
  }, []);

  // switching chats → jump to bottom instantly
  useLayoutEffect(() => {
    stickRef.current = true;
    scrollToEnd(false);
  }, [conversationKey, loading, scrollToEnd]);

  // new content → follow if the user is at the bottom
  useEffect(() => {
    if (stickRef.current) scrollToEnd(messages[messages.length - 1]?.status !== "streaming");
  }, [messages, scrollToEnd]);

  // user just sent something → always follow
  const lastRole = messages[messages.length - 1]?.role;
  useEffect(() => {
    if (busy) {
      stickRef.current = true;
      scrollToEnd();
    }
  }, [busy, lastRole, scrollToEnd]);

  const lastModelIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "model") return i;
    return -1;
  })();

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto px-3 pb-4 pt-5 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {loading ? (
            <div className="space-y-4 pt-4" aria-busy="true">
              {[60, 40, 52].map((w, i) => (
                <div
                  key={i}
                  className={`h-12 animate-pulse rounded-3xl bg-panel2 ${i === 1 ? "ml-auto" : ""}`}
                  style={{ width: `${w}%` }}
                />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex animate-fade-in flex-col items-center pt-[8vh] text-center">
              <div className="animate-float rounded-3xl shadow-[0_0_70px_-10px_rgba(139,92,246,0.6)]">
                <AkiraMark size={76} />
              </div>
              <div className="mt-7 max-w-[85%] rounded-3xl rounded-bl-lg border border-line bg-panel2 px-5 py-3 text-left text-[15px]">
                {GREETING}
              </div>
              <div className="mt-6 flex max-w-md flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    onClick={() => onStarter(s)}
                    disabled={busy}
                    className="rounded-full border border-line bg-panel/70 px-3.5 py-1.5 text-sm text-ink/85 transition hover:border-accent/50 hover:bg-accent/10 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                isLastModel={i === lastModelIdx && i === messages.length - 1}
                disabled={busy}
                onRegenerate={onRegenerate}
                onRetry={onRetry}
              />
            ))
          )}
          <div ref={endRef} className="h-px" />
        </div>
      </div>
      {showJump && (
        <button
          onClick={() => scrollToEnd()}
          aria-label="Scroll to latest message"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 animate-fade-in rounded-full border border-line bg-panel3/90 px-3.5 py-1.5 text-xs text-ink shadow-xl backdrop-blur hover:border-accent/50"
        >
          ↓ Latest
        </button>
      )}
    </div>
  );
}
