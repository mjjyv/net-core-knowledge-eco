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

export type CorridorRouteKind = "direct" | "horizontal-bus" | "vertical-gutter";

export interface ArchitectureEdgeData extends Record<string, unknown> {
  label?: string;
  relation: EdgeRelation;
  direction: EdgeDirection;
  crossCutting?: boolean;
  isDimmed: boolean;
  isHighlighted: boolean;
  isCurrentStep: boolean;
  stepOrders: number[];
  routeKind: CorridorRouteKind;
  corridorCoord?: number;
}

export type ArchitectureFlowEdge = Edge<ArchitectureEdgeData, "architectureEdge">;

interface Point {
  x: number;
  y: number;
}

/**
 * Xây dựng đường SVG vuông góc có bo tròn mượt ở mọi góc cua để cạnh đi gọn gàng trong hành lang trống.
 */
function buildRoundedOrthogonalPath(rawPoints: Point[], radius = 14): string {
  // Lọc bỏ các điểm trùng liên tiếp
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

  let edgePath = "";
  let labelX = (sourceX + targetX) / 2;
  let labelY = (sourceY + targetY) / 2;

  if (routeKind === "horizontal-bus" && typeof corridorCoord === "number") {
    // Rẽ thẳng ra hành lang ngang trống (trên tầng 1, dưới tầng 4 hoặc giữa hai tầng) để không cắt ngang bất kỳ ô nào
    const busY = corridorCoord;
    const points: Point[] = [
      { x: sourceX, y: sourceY },
      { x: sourceX, y: busY },
      { x: targetX, y: busY },
      { x: targetX, y: targetY }
    ];
    edgePath = buildRoundedOrthogonalPath(points, 14);
    // Đặt nhãn ngay giữa đoạn hành lang ngang hoàn toàn thoáng
    labelX = sourceX + (targetX - sourceX) * 0.5;
    labelY = busY;
  } else if (routeKind === "vertical-gutter" && typeof corridorCoord === "number") {
    // Rẽ ra rãnh dọc bên hông cột để vòng qua ô anh em đang xếp chồng bên dưới/trên
    const gutterX = corridorCoord;
    const points: Point[] = [
      { x: sourceX, y: sourceY },
      { x: gutterX, y: sourceY },
      { x: gutterX, y: targetY },
      { x: targetX, y: targetY }
    ];
    edgePath = buildRoundedOrthogonalPath(points, 14);
    labelX = gutterX;
    labelY = sourceY + (targetY - sourceY) * 0.5;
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

  const strokeWidth = isCurrentStep ? 3.2 : isHighlighted ? 2.3 : 1.35;
  const opacity = isDimmed ? 0.08 : isCurrentStep ? 1 : isHighlighted ? 0.95 : 0.52;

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
              pointerEvents: "none",
              zIndex: isCurrentStep ? 60 : 30
            }}
            className="flex items-center gap-1"
          >
            {stepOrders.length > 0 ? (
              <span
                className={`inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold shadow-sm ${
                  isCurrentStep
                    ? "scale-110 bg-[var(--accent-primary)] text-[var(--accent-on-primary)] ring-2 ring-[var(--bg-surface)]"
                    : "border border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                }`}
              >
                {stepOrders.join(",")}
              </span>
            ) : null}

            {data?.label && (isCurrentStep || (isHighlighted && stepOrders.length === 0)) ? (
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-2 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap text-[var(--text-primary)] shadow-xs">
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
