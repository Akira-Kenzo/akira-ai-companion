"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  open: boolean;
  initial: string;
  onSave: (title: string) => void;
  onCancel: () => void;
}

export function RenameDialog({ open, initial, onSave, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setValue(initial);
      setTimeout(() => ref.current?.select(), 30);
    }
  }, [open, initial]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in" onClick={onCancel}>
      <form
        className="w-full max-w-sm rounded-3xl border border-line bg-panel2 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onSave(value.trim());
        }}
        onKeyDown={(e) => e.key === "Escape" && onCancel()}
      >
        <h2 className="text-lg font-semibold">Rename chat</h2>
        <input
          ref={ref}
          value={value}
          maxLength={80}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Chat title"
          className="mt-4 w-full rounded-2xl border border-line bg-panel px-4 py-3 text-base outline-none focus:border-accent/60"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-line px-4 py-2 text-sm hover:bg-white/5">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!value.trim()}
            className="accent-gradient rounded-xl px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
