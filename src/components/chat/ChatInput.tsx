"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { SendIcon } from "@/components/ui/icons";

interface Props {
  busy: boolean;
  disabled?: boolean;
  focusKey: string | null;
  onSend: (text: string) => void;
}

const MAX_CHARS = 4000;

export function ChatInput({ busy, disabled, focusKey, onSend }: Props) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false);

  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);

  useEffect(resize, [value, resize]);

  // focus when switching chats (desktop only, avoids popping the mobile keyboard)
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) ref.current?.focus();
  }, [focusKey]);

  const canSend = value.trim().length > 0 && !busy && !disabled;

  function submit() {
    if (!canSend) return;
    onSend(value.trim());
    setValue("");
    requestAnimationFrame(() => {
      if (ref.current) ref.current.style.height = "auto";
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || composing.current || e.nativeEvent.isComposing) return;
    // On touch devices Enter inserts a newline (send button sends); on desktop Enter sends.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    submit();
  }

  return (
    <div className="safe-bottom border-t border-line/60 bg-bg/70 px-3 pt-3 backdrop-blur-xl sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-end gap-2 rounded-[28px] border border-line bg-panel2/90 p-1.5 pl-4 shadow-[0_0_40px_-18px_rgba(139,92,246,0.7)] transition focus-within:border-accent/50">
          <textarea
            ref={ref}
            value={value}
            rows={1}
            maxLength={MAX_CHARS}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            onCompositionStart={() => (composing.current = true)}
            onCompositionEnd={() => (composing.current = false)}
            placeholder="Message Akira…"
            aria-label="Message Akira"
            enterKeyHint="enter"
            autoComplete="off"
            className="max-h-[180px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-base leading-6 text-ink outline-none placeholder:text-muted/60"
          />
          <button
            onClick={submit}
            disabled={!canSend}
            aria-label="Send message"
            className="accent-gradient grid h-10 w-10 shrink-0 place-items-center rounded-full text-white shadow-lg shadow-accent/30 transition enabled:hover:brightness-110 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
          >
            {busy ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <SendIcon />
            )}
          </button>
        </div>
        <p className="mt-1.5 hidden text-center text-[11px] text-muted/60 sm:block">
          Enter to send · Shift + Enter for a new line · Akira is an AI inspired by Kartik
        </p>
      </div>
    </div>
  );
}
