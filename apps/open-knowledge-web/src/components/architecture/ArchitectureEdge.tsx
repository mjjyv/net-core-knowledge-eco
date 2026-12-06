"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps
} from "@xyflow/react";
import { memo } from "react";
import type { EdgeDirection, EdgeRelation } from "@/lib/architecture/schema";

export interface ArchitectureEdgeData extends Record<string, unknown> {
  label?: string;
  relation: EdgeRelation;
  direction: EdgeDirection;
  crossCutting?: boolean;
  isDimmed: boolean;
  isHighlighted: boolean;
  isCurrentStep: boolean;
  stepOrders: number[];
}

export type ArchitectureFlowEdge = Edge<ArchitectureEdgeData, "architectureEdge">;

export const ArchitectureEdge = memo(function ArchitectureEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data
}: EdgeProps<ArchitectureFlowEdge>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 16,
    offset: 20
  });

  const isDimmed = data?.isDimmed ?? false;
  const isHighlighted = data?.isHighlighted ?? false;
  const isCurrentStep = data?.isCurrentStep ?? false;
  const isCrossCutting = data?.crossCutting ?? false;
  const isStatic = data?.direction === "static";
  const stepOrders = data?.stepOrders ?? [];

  const strokeColor = isCurrentStep
    ? "var(--accent-primary)"
    : isHighlighted
      ? isStatic
        ? "#B45309"
        : "var(--accent-primary)"
      : isCrossCutting
        ? "#64748B"
        : isStatic
          ? "#B45309"
          : "#6B7280";

  const strokeWidth = isCurrentStep ? 3 : isHighlighted ? 2.25 : 1.35;
  const opacity = isDimmed ? 0.1 : isCurrentStep ? 1 : isHighlighted ? 0.95 : 0.55;

  const dashArray = isCurrentStep || isHighlighted
    ? isCrossCutting
      ? "6 4"
      : "8 5"
    : isCrossCutting || isStatic
      ? "5 4"
      : undefined;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        className={isCurrentStep || isHighlighted ? "arch-edge-animated" : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity,
          strokeDasharray: dashArray,
          transition: "opacity 200ms ease, stroke-width 200ms ease"
        }}
      />

      {(stepOrders.length > 0 || (isHighlighted && data?.label)) && !isDimmed ? (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "none"
            }}
            className="flex items-center gap-1"
          >
            {stepOrders.length > 0 ? (
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10.5px] font-bold shadow-xs ${
                  isCurrentStep
                    ? "scale-110 bg-[var(--accent-primary)] text-[var(--accent-on-primary)] ring-2 ring-[var(--bg-surface)]"
                    : "border border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                }`}
              >
                {stepOrders.join(",")}
              </span>
            ) : null}

            {data?.label && (isCurrentStep || (isHighlighted && stepOrders.length === 0)) ? (
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-1.5 py-0.5 font-mono text-[9.5px] font-medium whitespace-nowrap text-[var(--text-primary)] shadow-xs">
                {data.label}
              </span>
            ) : null}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
});

export const ARCHITECTURE_EDGE_TYPES = {
  architectureEdge: ArchitectureEdge
};
