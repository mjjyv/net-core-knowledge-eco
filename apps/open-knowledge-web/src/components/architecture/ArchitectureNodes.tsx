"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  ArrowDown,
  ArrowUp,
  Box,
  Cpu,
  Database,
  Diamond,
  FileCode2,
  GitCommitHorizontal,
  Layers,
  Radio,
  Server,
  Shield
} from "lucide-react";
import { memo } from "react";
import type {
  ArchitectureNode,
  AspectMeta,
  LayerMeta,
  NodeKind
} from "@/lib/architecture/schema";

export interface SwimlaneNodeData extends Record<string, unknown> {
  layer: LayerMeta;
  width: number;
  height: number;
  leftRailWidth: number;
}

export interface ColumnHeaderNodeData extends Record<string, unknown> {
  aspect: AspectMeta;
  width: number;
  height: number;
  isActiveAspect: boolean;
  isDimmed: boolean;
  onSelectAspect: (aspectId: AspectMeta["id"]) => void;
}

export interface ComponentNodeData extends Record<string, unknown> {
  archNode: ArchitectureNode;
  aspect: AspectMeta;
  layer: LayerMeta;
  isDimmed: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
  currentStepRole: "source" | "target" | null;
}

export type SwimlaneFlowNode = Node<SwimlaneNodeData, "swimlaneBand">;
export type ColumnHeaderFlowNode = Node<ColumnHeaderNodeData, "columnHeader">;
export type ComponentFlowNode = Node<ComponentNodeData, "componentCard">;

const KIND_ICON_MAP: Record<NodeKind, typeof Box> = {
  controller: Server,
  hub: Radio,
  worker: Cpu,
  middleware: Shield,
  service: Layers,
  entity: Diamond,
  contract: FileCode2,
  repository: Database,
  adapter: GitCommitHorizontal
};

const KIND_LABEL_MAP: Record<NodeKind, string> = {
  controller: "Controller",
  hub: "SignalR Hub",
  worker: "Worker",
  middleware: "Middleware",
  service: "Service",
  entity: "Entity",
  contract: "Contract",
  repository: "Repository",
  adapter: "Adapter"
};

export const SwimlaneBandNode = memo(function SwimlaneBandNode({
  data
}: NodeProps<SwimlaneFlowNode>) {
  const { layer, width, height, leftRailWidth } = data;
  const isDomain = layer.id === "domain";
  const isInfra = layer.id === "infrastructure";

  return (
    <div
      style={{ width, height }}
      className={`pointer-events-none relative flex rounded-xl border transition-colors ${
        isDomain
          ? "border-amber-500/35 bg-amber-50/40 dark:border-amber-500/25 dark:bg-amber-950/10"
          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]/55 dark:bg-[var(--bg-surface)]/45"
      }`}
    >
      <div
        style={{ width: leftRailWidth }}
        className="flex shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)]/90 p-4 rounded-l-xl"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold text-white"
              style={{ backgroundColor: layer.accentHex }}
            >
              Tầng {layer.order + 1}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
              {isDomain ? (
                <>
                  <Diamond className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                  CORE
                </>
              ) : isInfra ? (
                <>
                  <ArrowUp className="h-3 w-3 text-[var(--accent-primary)]" />
                  DIP
                </>
              ) : (
                <>
                  <ArrowDown className="h-3 w-3 text-[var(--text-muted)]" />
                  INWARD
                </>
              )}
            </span>
          </div>
          <p className="mt-2 font-mono text-xs font-bold text-[var(--text-primary)]">
            {layer.projectName}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            {layer.title}
          </p>
        </div>

        <p className="mt-2 line-clamp-3 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
          {layer.dependencyNote}
        </p>
      </div>
    </div>
  );
});

export const ColumnHeaderNode = memo(function ColumnHeaderNode({
  data
}: NodeProps<ColumnHeaderFlowNode>) {
  const { aspect, width, height, isActiveAspect, isDimmed, onSelectAspect } = data;

  return (
    <button
      type="button"
      onClick={() => onSelectAspect(aspect.id)}
      style={{ width, height }}
      title={`Bấm để lọc theo cột ${aspect.title}`}
      className={`nodrag nopan group flex flex-col justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
        aspect.isCrossCutting
          ? "border-dashed border-slate-400/70 bg-slate-100/80 dark:border-slate-600 dark:bg-slate-900/70"
          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]"
      } ${
        isActiveAspect
          ? "ring-2 ring-[var(--accent-primary)] ring-offset-1 ring-offset-[var(--bg-canvas)]"
          : ""
      } ${isDimmed ? "opacity-30" : "opacity-100"}`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${aspect.badgeClass}`}
        >
          {aspect.shortCode}
        </span>
        <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
          {aspect.protocol}
        </span>
      </div>

      <div>
        <p className="truncate text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
          {aspect.title}
        </p>
        <p className="truncate text-[10.5px] text-[var(--text-muted)]">{aspect.subtitle}</p>
      </div>
    </button>
  );
});

export const ComponentCardNode = memo(function ComponentCardNode({
  data
}: NodeProps<ComponentFlowNode>) {
  const {
    archNode,
    aspect,
    isDimmed,
    isSelected,
    isHighlighted,
    currentStepRole
  } = data;

  const Icon = KIND_ICON_MAP[archNode.kind] ?? Box;
  const kindLabel = KIND_LABEL_MAP[archNode.kind] ?? archNode.kind;
  const isCurrentStepEndpoint = currentStepRole !== null;

  return (
    <div
      style={{
        width: 220,
        height: 82,
        opacity: isDimmed ? 0.14 : 1
      }}
      className={`group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border bg-[var(--bg-surface)] px-3 py-2.5 transition-all duration-200 ${
        isCurrentStepEndpoint
          ? "border-amber-500 ring-2 ring-amber-500/45 shadow-md dark:border-amber-400 dark:ring-amber-400/40"
          : isSelected
            ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)] shadow-md"
            : isHighlighted
              ? "border-[var(--accent-primary)]/70 shadow-xs"
              : "border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:shadow-xs"
      }`}
    >
      <span
        className="absolute top-0 left-0 h-full w-1"
        style={{ backgroundColor: isCurrentStepEndpoint ? "#D97706" : aspect.accentHex }}
        aria-hidden="true"
      />

      <Handle
        type="target"
        position={Position.Top}
        id="t-top"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="source"
        position={Position.Top}
        id="s-top"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="target"
        position={Position.Bottom}
        id="t-bottom"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="s-bottom"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="t-left"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="source"
        position={Position.Left}
        id="s-left"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="target"
        position={Position.Right}
        id="t-right"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="s-right"
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />

      <div className="flex items-center justify-between gap-1.5 pl-1">
        <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--text-secondary)]">
          <Icon className="h-2.5 w-2.5 shrink-0" style={{ color: aspect.accentHex }} />
          {kindLabel}
        </span>
        {currentStepRole ? (
          <span className="rounded bg-amber-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white dark:bg-amber-500 dark:text-slate-950">
            {currentStepRole === "source" ? "Gọi đi" : "Nhận xử lý"}
          </span>
        ) : (
          <span className="font-mono text-[9.5px] font-semibold text-[var(--text-muted)]">
            {aspect.shortCode}
          </span>
        )}
      </div>

      <div className="pl-1">
        <p className="truncate text-[12.5px] font-bold leading-tight text-[var(--text-primary)]">
          {archNode.label}
        </p>
        <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-muted)]">
          {archNode.subtitle}
        </p>
      </div>
    </div>
  );
});

export const ARCHITECTURE_NODE_TYPES = {
  swimlaneBand: SwimlaneBandNode,
  columnHeader: ColumnHeaderNode,
  componentCard: ComponentCardNode
};
