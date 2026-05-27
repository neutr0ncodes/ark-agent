"use client";

import type { Reflection, Task, WorkingMemory } from "@/lib/arkiv/types";
import { Badge, EmptyState } from "@/components/ui/primitives";

export function TaskPanel({
  task,
  workingMemories,
  reflections,
  onStatusChange,
}: {
  task: Task | null;
  workingMemories: WorkingMemory[];
  reflections: Reflection[];
  onStatusChange: (status: Task["status"]) => void;
}) {
  if (!task) {
    return (
      <EmptyState
        title="Task will appear when the agent scopes the research"
        body="Once a thread becomes active, the right rail will show the current research objective."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="border border-slate-200 bg-white px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold tracking-tight text-slate-900">{task.title}</p>
            <p className="mt-2 text-sm text-slate-600">{task.description}</p>
          </div>
          <Badge tone={task.status === "active" ? "accent" : "neutral"}>{task.status}</Badge>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["active", "completed", "blocked", "archived"] as const).map((status) => (
            <button
              key={status}
              className={`px-3 py-1.5 text-xs font-medium transition ${
                task.status === status
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              onClick={() => onStatusChange(status)}
              type="button"
            >
              Mark {status}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
          Working memory
        </p>
        {workingMemories.length === 0 ? (
          <EmptyState
            title="No working memory yet"
            body="The agent will keep short-horizon planning notes here as it works."
          />
        ) : (
          workingMemories.map((item) => (
            <div
              key={item.arkivEntityKey}
              className="border border-slate-200 bg-white px-4 py-3"
            >
              <div className="flex gap-2">
                <Badge tone="accent">{item.kind}</Badge>
                <Badge>{item.status}</Badge>
              </div>
              <p className="mt-3 text-sm text-slate-700">{item.content}</p>
            </div>
          ))
        )}
      </div>
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
          Reflections
        </p>
        {reflections.length === 0 ? (
          <EmptyState
            title="No reflections yet"
            body="Insights, critiques, and improvement notes show up here after agent turns."
          />
        ) : (
          reflections.map((reflection) => (
            <div
              key={reflection.arkivEntityKey}
              className="border border-slate-200 bg-white px-4 py-3"
            >
              <div className="flex gap-2">
                <Badge tone="accent">{reflection.kind}</Badge>
                <Badge tone="warning">{reflection.importance}</Badge>
              </div>
              <p className="mt-3 text-sm text-slate-700">{reflection.content}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
