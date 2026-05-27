"use client";

import { useState } from "react";
import type { Conversation } from "@/lib/arkiv/types";
import { Badge, EmptyState, Panel, Skeleton } from "@/components/ui/primitives";

export function ConversationSidebar({
  conversations,
  selectedConversationKey,
  loading,
  onSelect,
  onCreate,
  onDelete,
}: {
  conversations: Conversation[];
  selectedConversationKey: string | null;
  loading: boolean;
  onSelect: (conversationKey: string) => void;
  onCreate: () => void;
  onDelete: (conversationKey: string) => Promise<void>;
}) {
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  async function handleDelete(conversationKey: string) {
    setOpenMenuKey(null);
    if (!window.confirm("Delete this conversation? This permanently removes it from Arkiv.")) {
      return;
    }
    setDeletingKey(conversationKey);
    try {
      await onDelete(conversationKey);
    } finally {
      setDeletingKey(null);
    }
  }

  return (
    <Panel className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400">
            Conversations
          </p>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">History</h2>
        </div>
        <button
          className="bg-[var(--accent-strong)] px-3.5 py-2 text-xs font-medium text-white transition hover:opacity-90"
          onClick={onCreate}
          type="button"
        >
          New
        </button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loading ? (
          <>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </>
        ) : conversations.length === 0 ? (
          <EmptyState
            title="No conversations yet"
            body="Start a conversation and it will appear here."
          />
        ) : (
          conversations.map((conversation) => {
            const isSelected = selectedConversationKey === conversation.arkivEntityKey;
            const isMenuOpen = openMenuKey === conversation.arkivEntityKey;
            const isDeleting = deletingKey === conversation.arkivEntityKey;

            return (
              <div
                key={conversation.arkivEntityKey}
                className={`relative border transition ${
                  isSelected
                    ? "border-slate-900 bg-slate-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                } ${isDeleting ? "opacity-50" : ""}`}
              >
                <button
                  className="w-full px-4 py-3 pr-10 text-left"
                  onClick={() => onSelect(conversation.arkivEntityKey)}
                  type="button"
                  disabled={isDeleting}
                >
                  <p className="font-medium text-slate-950">{conversation.title}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge tone={conversation.status === "active" ? "accent" : "neutral"}>
                      {conversation.status}
                    </Badge>
                    <span className="text-sm text-slate-600">
                      Updated {new Date(conversation.updatedAt).toLocaleString()}
                    </span>
                  </div>
                </button>

                <button
                  aria-label="Conversation options"
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  onClick={() =>
                    setOpenMenuKey(isMenuOpen ? null : conversation.arkivEntityKey)
                  }
                  type="button"
                  disabled={isDeleting}
                >
                  <span className="text-lg leading-none">⋯</span>
                </button>

                {isMenuOpen ? (
                  <>
                    <button
                      aria-hidden
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setOpenMenuKey(null)}
                      tabIndex={-1}
                      type="button"
                    />
                    <div className="absolute right-2 top-10 z-20 w-40 border border-slate-200 bg-white shadow-sm">
                      <button
                        className="block w-full px-4 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                        onClick={() => handleDelete(conversation.arkivEntityKey)}
                        type="button"
                      >
                        Delete conversation
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </Panel>
  );
}
