"use client";

import {
  ArrowDownRight,
  ArrowUpLeft,
  CheckCircle2,
  FileCode2,
  GitBranch,
  Layers,
  Play,
  X
} from "lucide-react";
import type {
  ArchitectureFlow,
  ArchitectureNode,
  AspectMeta,
  FocusScopeMode,
  LayerMeta
} from "@/lib/architecture/schema";

interface InspectorDrawerProps {
  node: ArchitectureNode;
  layer: LayerMeta;
  aspect: AspectMeta;
  focusMode: FocusScopeMode;
  upstreamCount: number;
  downstreamCount: number;
  relatedFlows: ArchitectureFlow[];
  onChangeFocusMode: (mode: FocusScopeMode) => void;
  onSelectFlow: (flowId: string) => void;
  onClose: () => void;
}

const FOCUS_MODES: Array<{ id: FocusScopeMode; label: string }> = [
  { id: "neighbors", label: "1-Hop" },
  { id: "upstream", label: "Upstream" },
  { id: "downstream", label: "Downstream" },
  { id: "chain", label: "Toàn chuỗi" }
];

export function InspectorDrawer({
  node,
  layer,
  aspect,
  focusMode,
  upstreamCount,
  downstreamCount,
  relatedFlows,
  onChangeFocusMode,
  onSelectFlow,
  onClose
}: InspectorDrawerProps) {
  return (
    <aside
      aria-label={`Chi tiết thành phần ${node.label}`}
      data-testid="arch-inspector-drawer"
      className="flex h-full w-full flex-col border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:w-88 lg:shrink-0 lg:border-t-0 lg:border-l"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
              style={{ backgroundColor: layer.accentHex }}
            >
              {layer.projectName}
            </span>
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${aspect.badgeClass}`}
            >
              {aspect.shortCode} · {aspect.title}
            </span>
          </div>
          <h2 className="mt-2 truncate font-serif text-lg font-bold text-[var(--text-primary)]">
            {node.label}
          </h2>
          <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
            {node.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng chi tiết"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Focus Mode & Dependency Stats */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
            <span>Phạm vi Focus + Context</span>
            <div className="flex items-center gap-2 font-mono text-[10.5px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-0.5" title="Thành phần gọi / phụ thuộc vào nút này">
                <ArrowUpLeft className="h-3 w-3" />
                {upstreamCount}
              </span>
              <span className="inline-flex items-center gap-0.5" title="Thành phần được nút này gọi / phụ thuộc">
                <ArrowDownRight className="h-3 w-3" />
                {downstreamCount}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-1">
            {FOCUS_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeFocusMode(m.id)}
                className={`rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  focusMode === m.id
                    ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </section>

        {/* Summary */}
        <section className="space-y-1.5">
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{node.summary}</p>
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span className="truncate" title={node.sourcePath}>
              {node.sourcePath}
            </span>
          </div>
        </section>

        {/* Highlights */}
        {node.highlights.length > 0 ? (
          <section className="flex flex-wrap gap-1.5">
            {node.highlights.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--text-primary)]"
              >
                {tag}
              </span>
            ))}
          </section>
        ) : null}

        {/* Responsibilities */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
            <Layers className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Trách nhiệm chính
          </h3>
          <ul className="space-y-1.5">
            {node.responsibilities.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Related Flows */}
        <section className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
            <GitBranch className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Luồng đi qua thành phần này ({relatedFlows.length})
          </h3>

          {relatedFlows.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Thành phần này chủ yếu xuất hiện ở chế độ Static Dependencies (Clean Architecture DIP).
            </p>
          ) : (
            <div className="space-y-1.5">
              {relatedFlows.map((flow) => (
                <button
                  key={flow.id}
                  type="button"
                  onClick={() => onSelectFlow(flow.id)}
                  className="group flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-left transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-bold text-[var(--accent-primary)]">
                      {flow.code}
                    </span>
                    <p className="truncate text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                      {flow.name}
                    </p>
                  </div>
                  <Play className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)]" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
