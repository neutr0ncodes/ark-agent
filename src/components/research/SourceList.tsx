"use client";

import type { ResearchSource } from "@/lib/arkiv/types";
import { Badge, EmptyState } from "@/components/ui/primitives";

export function SourceList({ sources }: { sources: ResearchSource[] }) {
  if (sources.length === 0) {
    return (
      <EmptyState
        title="No sources yet"
        body="Source cards appear after the first successful web research step."
      />
    );
  }

  return (
    <div className="space-y-3">
      {sources.map((source) => (
        <div key={source.arkivEntityKey} className="border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {source.taskKey ? <Badge tone="accent">task-linked</Badge> : null}
            {source.longTermMemoryKey ? <Badge>memory-linked</Badge> : null}
          </div>
          <p className="mt-3 text-sm text-slate-800">{source.distilledNotes}</p>
          <a
            className="mt-3 inline-block text-xs text-[var(--accent-strong)] underline"
            href={source.sourceUrl}
            rel="noreferrer"
            target="_blank"
          >
            {source.sourceUrl}
          </a>
        </div>
      ))}
    </div>
  );
}
