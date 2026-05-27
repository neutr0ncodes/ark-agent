"use client";

import type { Message, ResearchSource } from "@/lib/arkiv/types";
import { AlertBanner, Panel } from "@/components/ui/primitives";
import { ChatComposer } from "@/components/research/ChatComposer";
import { MessageList } from "@/components/research/MessageList";

export function ResearchChatPanel({
  messages,
  loading,
  isStreaming,
  warning,
  sources,
  onSubmit,
}: {
  messages: Message[];
  loading: boolean;
  isStreaming: boolean;
  warning?: string;
  sources: ResearchSource[];
  onSubmit: (message: string) => Promise<void>;
}) {
  return (
    <Panel className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="border-b border-slate-200 px-6 py-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400">
          Workspace
        </p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
          Research conversation
        </h1>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {warning ? <AlertBanner>{warning}</AlertBanner> : null}
        <MessageList loading={loading} messages={messages} isStreaming={isStreaming} />
      </div>
      {sources.length > 0 ? (
        <div className="border-t border-slate-200 px-6 py-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
            Sources
          </p>
          <div className="flex flex-wrap gap-2">
            {sources.slice(0, 4).map((source) => (
              <a
                key={`${source.arkivEntityKey}-${source.sourceUrl}`}
                className="border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                href={source.sourceUrl}
                rel="noreferrer"
                target="_blank"
              >
                {new URL(source.sourceUrl).hostname}
              </a>
            ))}
          </div>
        </div>
      ) : null}
      <div className="border-t border-slate-200 px-6 py-3">
        <ChatComposer disabled={isStreaming} onSubmit={onSubmit} />
      </div>
    </Panel>
  );
}
