"use client";

import type { LongTermMemory } from "@/lib/arkiv/types";
import { Badge, EmptyState } from "@/components/ui/primitives";

export function MemoryInspector({ memories }: { memories: LongTermMemory[] }) {
  if (memories.length === 0) {
    return (
      <EmptyState
        title="No memories yet"
        body="Durable findings appear here after the agent distills research into Arkiv."
      />
    );
  }

  return (
    <div className="space-y-3">
      {memories.map((memory) => (
        <div key={memory.arkivEntityKey} className="border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone="accent">{memory.kind}</Badge>
            <Badge>{memory.scopeType}</Badge>
            <Badge tone="warning">importance {memory.importance}</Badge>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-800">{memory.content}</p>
          {memory.sourceUrl ? (
            <a
              className="mt-3 inline-block text-xs text-[var(--accent-strong)] underline"
              href={memory.sourceUrl}
              rel="noreferrer"
              target="_blank"
            >
              {memory.sourceUrl}
            </a>
          ) : null}
        </div>
      ))}
    </div>
  );
}
