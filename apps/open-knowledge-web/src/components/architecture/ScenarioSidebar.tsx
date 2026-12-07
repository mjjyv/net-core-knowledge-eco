"use client";

import { GitBranch, PlayCircle, Search, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  ActorRole,
  ArchitectureFlow,
  AspectMeta,
  FlowCategory,
  VerticalAspectId
} from "@/lib/architecture/schema";

interface ScenarioSidebarProps {
  flows: ArchitectureFlow[];
  aspects: AspectMeta[];
  activeFlowId: string | null;
  activeAspectFilter: VerticalAspectId | null;
  onSelectFlow: (flowId: string | null) => void;
  onSelectAspectFilter: (aspectId: VerticalAspectId | null) => void;
}

const ACTOR_BADGE_MAP: Record<ActorRole, string> = {
  Guest: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  Audience: "bg-sky-50 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300",
  Presenter: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  Host: "bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300",
  System: "bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
};

export function ScenarioSidebar({
  flows,
  aspects,
  activeFlowId,
  activeAspectFilter,
  onSelectFlow,
  onSelectAspectFilter
}: ScenarioSidebarProps) {
  const [activeTab, setActiveTab] = useState<FlowCategory>("use_case");
  const [searchQuery, setSearchQuery] = useState("");

  const aspectMap = useMemo(() => new Map(aspects.map((a) => [a.id, a])), [aspects]);

  const useCaseCount = useMemo(
    () => flows.filter((f) => f.category === "use_case").length,
    [flows]
  );
  const sequenceCount = useMemo(
    () => flows.filter((f) => f.category === "sequence").length,
    [flows]
  );

  const filteredFlows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flows.filter((flow) => {
      if (flow.category !== activeTab) {
        return false;
      }
      if (activeAspectFilter && flow.aspect !== activeAspectFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        flow.code.toLowerCase().includes(q) ||
        flow.name.toLowerCase().includes(q) ||
        flow.summary.toLowerCase().includes(q) ||
        flow.actor.toLowerCase().includes(q)
      );
    });
  }, [flows, activeTab, activeAspectFilter, searchQuery]);

  return (
    <aside
      aria-label="Bảng kịch bản Use Cases và Sequence Flows"
      className="flex h-full w-full flex-col border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:w-68 lg:shrink-0 lg:border-r lg:border-b-0 xl:w-72"
    >
      {/* 2 Tabs: Use Cases vs Sequence Flows */}
      <div className="grid grid-cols-2 border-b border-[var(--border-hairline)] p-2 gap-1.5 bg-[var(--bg-subtle)]/50">
        <button
          type="button"
          onClick={() => setActiveTab("use_case")}
          data-testid="arch-tab-usecases"
          className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "use_case"
              ? "bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-xs ring-1 ring-[var(--border-hairline)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Use Cases ({useCaseCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sequence")}
          data-testid="arch-tab-sequences"
          className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "sequence"
              ? "bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-xs ring-1 ring-[var(--border-hairline)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span>Sequence ({sequenceCount})</span>
        </button>
      </div>

      {/* Search & Aspect Filter */}
      <div className="space-y-2.5 border-b border-[var(--border-hairline)] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm luồng, Actor, mã UC/SEQ..."
            aria-label="Tìm kiếm Use Case hoặc Sequence Flow"
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 pr-7 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => onSelectAspectFilter(null)}
            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
              activeAspectFilter === null
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Tất cả
          </button>
          {aspects.map((aspect) => {
            const isSelected = activeAspectFilter === aspect.id;
            return (
              <button
                key={aspect.id}
                type="button"
                onClick={() => onSelectAspectFilter(isSelected ? null : aspect.id)}
                title={aspect.title}
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  isSelected
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {aspect.shortCode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Flow List */}
      <div className="flex-1 divide-y divide-[var(--border-hairline)] overflow-y-auto">
        {filteredFlows.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)]">
            Không tìm thấy kịch bản phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          filteredFlows.map((flow) => {
            const isActive = activeFlowId === flow.id;
            const aspect = aspectMap.get(flow.aspect);
            return (
              <button
                key={flow.id}
                type="button"
                data-testid={`arch-flow-${flow.id}`}
                onClick={() => onSelectFlow(isActive ? null : flow.id)}
                className={`group flex w-full flex-col gap-1.5 px-3.5 py-3 text-left transition-colors ${
                  isActive
                    ? "bg-[var(--accent-soft)]/80"
                    : "hover:bg-[var(--bg-subtle)]/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                      {flow.code}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${ACTOR_BADGE_MAP[flow.actor]}`}
                    >
                      {flow.actor}
                    </span>
                    {aspect ? (
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${aspect.badgeClass}`}
                      >
                        {aspect.shortCode}
                      </span>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                    <PlayCircle
                      className={`h-3 w-3 ${
                        isActive ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"
                      }`}
                    />
                    {flow.steps.length} bước
                  </span>
                </div>

                <p
                  className={`text-xs font-semibold leading-snug ${
                    isActive
                      ? "text-[var(--accent-primary)]"
                      : "text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]"
                  }`}
                >
                  {flow.name}
                </p>

                <p className="line-clamp-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {flow.summary}
                </p>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
