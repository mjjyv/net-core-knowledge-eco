"use client";

import {
  ArrowRight,
  Code2,
  FileCode2,
  Layers,
  Lightbulb,
  Sparkles,
  X
} from "lucide-react";
import type {
  ArchitectureFlow,
  ArchitectureNode,
  FlowStep
} from "@/lib/architecture/schema";
import type { StepCodeDetail } from "@/lib/architecture/step-code-details";

interface StepDetailPanelProps {
  flow: ArchitectureFlow;
  step: FlowStep;
  codeDetail: StepCodeDetail;
  sourceNode?: ArchitectureNode;
  targetNode?: ArchitectureNode;
  onInspectNode: (nodeId: string) => void;
  onClose: () => void;
}

export function StepDetailPanel({
  flow,
  step,
  codeDetail,
  sourceNode,
  targetNode,
  onInspectNode,
  onClose
}: StepDetailPanelProps) {
  return (
    <aside
      aria-label={`Chi tiết mã nguồn Bước ${step.order}`}
      data-testid="arch-step-detail-panel"
      className="flex h-full w-full flex-col border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:w-72 lg:shrink-0 lg:border-t-0 lg:border-l xl:w-80"
    >
      {/* Header nổi bật cùng tông Amber với bước đang xem */}
      <div className="flex items-start justify-between gap-2 border-b border-amber-300/60 bg-amber-50/70 px-3.5 py-3 dark:border-amber-700/50 dark:bg-amber-950/25">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-md bg-amber-600 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-white dark:bg-amber-500 dark:text-slate-950">
              Bước {step.order}/{flow.steps.length}
            </span>
            <span className="rounded border border-amber-400/60 bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-600/60 dark:text-amber-300">
              {codeDetail.patternTag}
            </span>
          </div>
          <h2 className="mt-1.5 text-xs font-bold leading-snug text-[var(--text-primary)]">
            Chi tiết mã nguồn bước đang xem
          </h2>
          <p className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--text-muted)]">
            {flow.code} · {flow.actor}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Ẩn bảng chi tiết bước"
          title="Ẩn bảng chi tiết bước"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
        {/* Chiều gọi Từ -> Tới */}
        <section className="space-y-1.5">
          <p className="flex items-center gap-1 text-[10.5px] font-bold tracking-wide text-[var(--text-muted)] uppercase">
            <Layers className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            Luồng gọi (Từ → Tới)
          </p>
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 p-2 text-[11px]">
            {sourceNode ? (
              <button
                type="button"
                onClick={() => onInspectNode(sourceNode.id)}
                title="Bấm để xem toàn bộ thông tin ô nguồn"
                className="rounded border border-amber-400/60 bg-[var(--bg-surface)] px-2 py-0.5 font-semibold text-[var(--text-primary)] transition-colors hover:border-amber-600 hover:text-amber-700 dark:hover:text-amber-300"
              >
                {sourceNode.label}
              </button>
            ) : null}
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            {targetNode ? (
              <button
                type="button"
                onClick={() => onInspectNode(targetNode.id)}
                title="Bấm để xem toàn bộ thông tin ô đích"
                className="rounded border border-amber-400/60 bg-[var(--bg-surface)] px-2 py-0.5 font-semibold text-[var(--text-primary)] transition-colors hover:border-amber-600 hover:text-amber-700 dark:hover:text-amber-300"
              >
                {targetNode.label}
              </button>
            ) : null}
          </div>
        </section>

        {/* Tệp mã nguồn thực thi */}
        <section className="space-y-1.5">
          <p className="flex items-center gap-1 text-[10.5px] font-bold tracking-wide text-[var(--text-muted)] uppercase">
            <FileCode2 className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            Tệp mã nguồn (File)
          </p>
          <div className="space-y-1.5">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-code)] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed break-all text-[var(--text-primary)]">
              {codeDetail.primaryFile}
            </div>
            {codeDetail.secondaryFile ? (
              <div className="rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed break-all text-[var(--text-secondary)]">
                ↳ {codeDetail.secondaryFile}
              </div>
            ) : null}
          </div>
        </section>

        {/* Phương thức làm việc */}
        <section className="space-y-1.5">
          <p className="flex items-center gap-1 text-[10.5px] font-bold tracking-wide text-[var(--text-muted)] uppercase">
            <Code2 className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            Phương thức xử lý (Method)
          </p>
          <div
            data-testid="arch-step-method"
            className="rounded-lg border border-amber-300/60 bg-amber-50/50 px-2.5 py-2 font-mono text-[11px] font-medium leading-relaxed break-words text-[var(--text-primary)] dark:border-amber-700/50 dark:bg-amber-950/20"
          >
            {codeDetail.methodSignature}
          </div>
        </section>

        {/* Dữ liệu / Payload */}
        {step.payload ? (
          <section className="space-y-1.5">
            <p className="flex items-center gap-1 text-[10.5px] font-bold tracking-wide text-[var(--text-muted)] uppercase">
              <Sparkles className="h-3 w-3 text-[var(--accent-primary)]" />
              Dữ liệu / Kết quả (Payload)
            </p>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-code)] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed break-words text-[var(--text-secondary)]">
              {step.payload}
            </div>
          </section>
        ) : null}

        {/* Giải thích người mới */}
        <section className="rounded-lg border border-teal-300/60 bg-[var(--accent-soft)]/70 p-2.5 dark:border-teal-800/70">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent-primary)]">
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            <span>Tóm tắt cho người mới</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">
            {step.beginnerNote}
          </p>
        </section>
      </div>
    </aside>
  );
}
