"use client";

import type { Message } from "@/lib/arkiv/types";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { AgentRunningPet } from "@/components/research/AgentRunningPet";

export function MessageList({
  messages,
  loading,
  isStreaming = false,
}: {
  messages: Message[];
  loading: boolean;
  isStreaming?: boolean;
}) {
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-4/5" />
        <Skeleton className="ml-auto h-20 w-3/5" />
        <Skeleton className="h-28 w-5/6" />
      </div>
    );
  }

  if (messages.length === 0 && !isStreaming) {
    return (
      <EmptyState
        title="Start a conversation"
        body="Ask a question, request a comparison, or open a line of inquiry to begin."
      />
    );
  }

  // Between sending and the first streamed token there is no assistant bubble
  // yet, so run the dino pet on the agent side to signal it is working.
  const lastMessage = messages[messages.length - 1];
  const showPet = isStreaming && (!lastMessage || lastMessage.role !== "assistant");

  return (
    <div className="space-y-3">
      {messages.map((message) => {
        const isUser = message.role === "user";
        const isTool = message.role === "tool";

        return (
          <article
            key={`${message.arkivEntityKey}-${message.sequence}`}
            className={`max-w-[88%] border px-4 py-3 ${
              isUser
                ? "ml-auto border-slate-900 bg-[var(--accent-strong)] text-white"
                : isTool
                  ? "border-slate-200 bg-slate-50 text-slate-800"
                  : "border-slate-200 bg-white text-slate-900"
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span
                className={`text-[11px] font-medium uppercase tracking-wide ${
                  isUser ? "text-white/70" : "text-slate-400"
                }`}
              >
                {message.role}
              </span>
              <span className={`text-[11px] ${isUser ? "text-white/60" : "text-slate-400"}`}>
                #{message.sequence}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
          </article>
        );
      })}

      {showPet ? (
        <article className="max-w-[88%] border border-slate-200 bg-white px-4 py-3">
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
            assistant
          </div>
          <AgentRunningPet />
        </article>
      ) : null}
    </div>
  );
}
