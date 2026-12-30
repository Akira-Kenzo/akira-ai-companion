"use client";

import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AkiraMark } from "@/components/ui/AkiraLogo";
import { CheckIcon, CopyIcon, RefreshIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/ToastProvider";
import type { UiMessage } from "./types";

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return time;
  return `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function TypingDots() {
  return (
    <div className="flex items-center gap-1.5 py-1.5" aria-label="Akira is typing">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-2 w-2 animate-dot rounded-full bg-accent"
          style={{ animationDelay: `${i * 0.16}s` }}
        />
      ))}
    </div>
  );
}

interface Props {
  message: UiMessage;
  isLastModel?: boolean;
  disabled?: boolean;
  onRegenerate?: () => void;
  onRetry?: () => void;
}

function MessageBubbleImpl({ message, isLastModel, disabled, onRegenerate, onRetry }: Props) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const streaming = message.status === "streaming";
  const failed = message.status === "error";

  async function onCopy() {
    if (await copyText(message.content)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } else toast.error("Couldn't copy to clipboard.");
  }

  if (isUser) {
    return (
      <div className="flex animate-msg-in justify-end">
        <div className="group flex max-w-[85%] flex-col items-end sm:max-w-[75%]">
          <div className="accent-gradient whitespace-pre-wrap break-words rounded-3xl rounded-br-lg px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-lg shadow-accent/10 [overflow-wrap:anywhere]">
            {message.content}
          </div>
          <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-muted/80">
            <button
              onClick={onCopy}
              aria-label="Copy message"
              className="opacity-0 transition hover:text-ink focus:opacity-100 group-hover:opacity-100 max-sm:opacity-60"
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </button>
            <span>{formatTime(message.createdAt)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex animate-msg-in items-end gap-2.5">
      <div className="mb-5 hidden shrink-0 sm:block">
        <AkiraMark size={30} />
      </div>
      <div className="group flex max-w-[88%] flex-col items-start sm:max-w-[78%]">
        <div
          className={`rounded-3xl rounded-bl-lg border px-4 py-2.5 text-[15px] ${
            failed ? "border-red-500/30 bg-red-950/30 text-red-100" : "border-line bg-panel2 text-ink"
          }`}
        >
          {failed ? (
            <div className="space-y-2">
              <p className="leading-relaxed">{message.errorText ?? "Couldn't get a reply."}</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  disabled={disabled}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 px-2.5 py-1 text-xs font-medium hover:bg-red-500/10 disabled:opacity-50"
                >
                  <RefreshIcon /> Try again
                </button>
              )}
            </div>
          ) : message.content === "" && streaming ? (
            <TypingDots />
          ) : (
            <div className={`md ${streaming ? "caret" : ""}`}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  a: ({ ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>
        {!streaming && (
          <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-muted/80">
            <span>{formatTime(message.createdAt)}</span>
            {!failed && (
              <>
                <button
                  onClick={onCopy}
                  aria-label="Copy message"
                  className="opacity-0 transition hover:text-ink focus:opacity-100 group-hover:opacity-100 max-sm:opacity-60"
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </button>
                {isLastModel && onRegenerate && (
                  <button
                    onClick={onRegenerate}
                    disabled={disabled}
                    aria-label="Regenerate response"
                    title="Regenerate response"
                    className="opacity-0 transition hover:text-ink focus:opacity-100 disabled:opacity-30 group-hover:opacity-100 max-sm:opacity-60"
                  >
                    <RefreshIcon />
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export const MessageBubble = memo(MessageBubbleImpl);
