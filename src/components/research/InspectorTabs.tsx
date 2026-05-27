"use client";

import type { Reflection, LongTermMemory, ResearchSource, Task, WorkingMemory } from "@/lib/arkiv/types";
import type { InspectorTab } from "@/store/research-store";
import { Panel } from "@/components/ui/primitives";
import { MemoryInspector } from "@/components/research/MemoryInspector";
import { SourceList } from "@/components/research/SourceList";
import { TaskPanel } from "@/components/research/TaskPanel";

export function InspectorTabs({
  activeTab,
  onTabChange,
  memories,
  task,
  workingMemories,
  reflections,
  sources,
  onStatusChange,
}: {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  memories: LongTermMemory[];
  task: Task | null;
  workingMemories: WorkingMemory[];
  reflections: Reflection[];
  sources: ResearchSource[];
  onStatusChange: (status: Task["status"]) => void;
}) {
  return (
    <Panel className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="flex gap-2">
          {(["memory", "task", "sources"] as const).map((tab) => (
            <button
              key={tab}
              className={`px-3 py-1.5 text-xs font-medium transition ${
                activeTab === tab
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              onClick={() => onTabChange(tab)}
              type="button"
            >
              {tab === "memory" ? "Memory" : tab === "task" ? "Task" : "Sources"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "memory" ? <MemoryInspector memories={memories} /> : null}
        {activeTab === "task" ? (
          <TaskPanel
            task={task}
            workingMemories={workingMemories}
            reflections={reflections}
            onStatusChange={onStatusChange}
          />
        ) : null}
        {activeTab === "sources" ? <SourceList sources={sources} /> : null}
      </div>
    </Panel>
  );
}
