"use client";

import { useState } from "react";

export function ChatComposer({
  disabled,
  onSubmit,
}: {
  disabled: boolean;
  onSubmit: (message: string) => Promise<void>;
}) {
  const [value, setValue] = useState("");

  return (
    <form
      className="border border-slate-200 bg-white p-2.5"
      onSubmit={async (event) => {
        event.preventDefault();
        const message = value.trim();
        if (!message || disabled) return;
        setValue("");
        await onSubmit(message);
      }}
    >
      <textarea
        className="min-h-20 w-full resize-none border border-transparent bg-slate-50 px-4 py-2.5 text-sm leading-6 outline-none placeholder:text-slate-400 focus:border-slate-300"
        disabled={disabled}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          // Enter sends; Shift+Enter inserts a newline. Ignore Enter while an IME
          // composition is active so it doesn't submit mid-word.
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            (event.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
          }
        }}
        placeholder="Ask a question, request a comparison, or a cited summary…"
        value={value}
      />
      <div className="mt-2 flex items-center justify-between px-1">
        <p className="text-[11px] text-slate-400">Enter to send · Shift + Enter for a new line</p>
        <button
          className="bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:bg-slate-300"
          disabled={disabled || value.trim().length === 0}
          type="submit"
        >
          {disabled ? "Researching…" : "Send"}
        </button>
      </div>
    </form>
  );
}
