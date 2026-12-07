"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps
} from "@xyflow/react";
import { memo } from "react";
import type { CorridorRouteKind } from "@/lib/architecture/edge-router";
import type { EdgeDirection, EdgeRelation } from "@/lib/architecture/schema";

export interface ArchitectureEdgeData extends Record<string, unknown> {
  label?: string;
  relation: EdgeRelation;
  direction: EdgeDirection;
  crossCutting?: boolean;
  isDimmed: boolean;
  isHighlighted: boolean;
  isCurrentStep: boolean;
  /** True khi đang bật chế độ xem từng bước (có 1 bước cụ thể đang active) để làm dịu các bước còn lại */
  hasActiveStep: boolean;
  stepOrders: number[];
  routeKind: CorridorRouteKind;
  corridorCoord?: number;
  labelRatio?: number;
}

export type ArchitectureFlowEdge = Edge<ArchitectureEdgeData, "architectureEdge">;

interface Point {
  x: number;
  y: number;
}

function buildRoundedOrthogonalPath(rawPoints: Point[], radius = 13): string {
  const points: Point[] = [];
  for (const pt of rawPoints) {
    const prev = points[points.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 1) {
      points.push(pt);
    }
  }

  if (points.length < 2) {
    return "";
  }

  let d = `M ${points[0]!.x} ${points[0]!.y}`;

  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;

    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1 || len2 < 1) {
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const inX = p1.x - (v1x / len1) * r;
    const inY = p1.y - (v1y / len1) * r;
    const outX = p1.x + (v2x / len2) * r;
    const outY = p1.y + (v2y / len2) * r;

    d += ` L ${inX} ${inY} Q ${p1.x} ${p1.y} ${outX} ${outY}`;
  }

  const last = points[points.length - 1]!;
  d += ` L ${last.x} ${last.y}`;
  return d;
}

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
  const routeKind = data?.routeKind ?? "direct";
  const corridorCoord = data?.corridorCoord;
  const labelRatio = data?.labelRatio ?? 0.5;

  let edgePath = "";
  let labelX = (sourceX + targetX) / 2;
  let labelY = (sourceY + targetY) / 2;

  if (routeKind === "horizontal-bus" && typeof corridorCoord === "number") {
    const busY = corridorCoord;
    const points: Point[] = [
      { x: sourceX, y: sourceY },
      { x: sourceX, y: busY },
      { x: targetX, y: busY },
      { x: targetX, y: targetY }
    ];
    edgePath = buildRoundedOrthogonalPath(points, 14);
    labelX = sourceX + (targetX - sourceX) * labelRatio;
    labelY = busY;
  } else if (routeKind === "vertical-gutter" && typeof corridorCoord === "number") {
    const gutterX = corridorCoord;
    const points: Point[] = [
      { x: sourceX, y: sourceY },
      { x: gutterX, y: sourceY },
      { x: gutterX, y: targetY },
      { x: targetX, y: targetY }
    ];
    edgePath = buildRoundedOrthogonalPath(points, 14);
    labelX = gutterX;
    labelY = sourceY + (targetY - sourceY) * labelRatio;
  } else if (routeKind === "bottom-bypass" && typeof corridorCoord === "number") {
    // Xuất phát từ ĐÁY Service -> xuống 12px -> lách qua khe sát cạnh thẻ anh em -> vào ĐỈNH Entity
    const bypassX = corridorCoord;
    const dropY = sourceY + 12;
    const approachY = targetY - 18;
    const points: Point[] = [
      { x: sourceX, y: sourceY },
      { x: sourceX, y: dropY },
      { x: bypassX, y: dropY },
      { x: bypassX, y: approachY },
      { x: targetX, y: approachY },
      { x: targetX, y: targetY }
    ];
    edgePath = buildRoundedOrthogonalPath(points, 10);
    labelX = bypassX;
    labelY = dropY + (approachY - dropY) * labelRatio;
  } else {
    const [smoothPath, sLabelX, sLabelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 16,
      offset: 22
    });
    edgePath = smoothPath;
    labelX = sLabelX;
    labelY = sLabelY;
  }

  const isDimmed = data?.isDimmed ?? false;
  const isHighlighted = data?.isHighlighted ?? false;
  const isCurrentStep = data?.isCurrentStep ?? false;
  const hasActiveStep = data?.hasActiveStep ?? false;
  const isCrossCutting = data?.crossCutting ?? false;
  const isStatic = data?.direction === "static";
  const stepOrders = data?.stepOrders ?? [];

  // Khi đang xem 1 bước cụ thể: tô màu CAM HỔ PHÁCH nổi bật (#D97706) cho bước đang xem,
  // còn các bước khác trong cùng luồng dịu xuống (muted teal) để bước đang xem bật hẳn lên!
  const isOtherStepInActiveFlow = hasActiveStep && isHighlighted && !isCurrentStep;

  const strokeColor = isCurrentStep
    ? "#D97706"
    : isHighlighted
      ? isStatic
        ? "#B45309"
        : "var(--accent-primary)"
      : isCrossCutting
        ? "#64748B"
        : isStatic
          ? "#B45309"
          : "#6B7280";

  const strokeWidth = isCurrentStep
    ? 3.6
    : isOtherStepInActiveFlow
      ? 1.75
      : isHighlighted
        ? 2.25
        : 1.3;

  const opacity = isDimmed
    ? 0.08
    : isCurrentStep
      ? 1
      : isOtherStepInActiveFlow
        ? 0.48
        : isHighlighted
          ? 0.92
          : 0.48;

  const animateDash = isCurrentStep || (isHighlighted && !hasActiveStep);
  const dashArray = isCurrentStep
    ? "9 5"
    : isOtherStepInActiveFlow
      ? isCrossCutting
        ? "5 4"
        : undefined
      : isHighlighted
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
        className={animateDash ? "arch-edge-animated" : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity,
          strokeDasharray: dashArray,
          filter: isCurrentStep ? "drop-shadow(0 0 4px rgba(217, 119, 6, 0.45))" : undefined,
          transition: "opacity 200ms ease, stroke-width 200ms ease, stroke 200ms ease"
        }}
      />

      {(stepOrders.length > 0 || (isHighlighted && data?.label)) && !isDimmed ? (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "none",
              zIndex: isCurrentStep ? 80 : 30
            }}
            className="flex items-center gap-1"
          >
            {stepOrders.length > 0 ? (
              <span
                className={`inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold shadow-sm transition-transform ${
                  isCurrentStep
                    ? "scale-115 bg-amber-600 text-white ring-2 ring-amber-200 dark:bg-amber-500 dark:text-slate-950 dark:ring-amber-900"
                    : "border border-[var(--accent-primary)]/70 bg-[var(--bg-surface)]/95 text-[var(--accent-primary)] opacity-85"
                }`}
              >
                {stepOrders.join(",")}
              </span>
            ) : null}

            {data?.label && (isCurrentStep || (isHighlighted && stepOrders.length === 0)) ? (
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap shadow-xs ${
                  isCurrentStep
                    ? "border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500/80 dark:bg-amber-950/95 dark:text-amber-200"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)]"
                }`}
              >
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
