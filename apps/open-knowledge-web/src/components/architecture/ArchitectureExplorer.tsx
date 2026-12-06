"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GitFork,
  Layers,
  Lightbulb,
  Maximize2,
  PanelLeft,
  Pause,
  Play,
  RotateCcw,
  Workflow,
  X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ARCHITECTURE_EDGE_TYPES,
  type ArchitectureFlowEdge,
  type CorridorRouteKind
} from "@/components/architecture/ArchitectureEdge";
import {
  ARCHITECTURE_NODE_TYPES,
  type ColumnHeaderFlowNode,
  type ComponentFlowNode,
  type SwimlaneFlowNode
} from "@/components/architecture/ArchitectureNodes";
import { InspectorDrawer } from "@/components/architecture/InspectorDrawer";
import { ScenarioSidebar } from "@/components/architecture/ScenarioSidebar";
import { ARCHITECTURE_DATASET } from "@/lib/architecture/architecture-data";
import {
  computeFlowHighlight,
  computeNodeFocus,
  computeSwimlaneLayout,
  getFlowsPassingThroughNode,
  LAYOUT_CONSTANTS,
  type CorridorGeometry,
  type PositionedNode
} from "@/lib/architecture/graph-engine";
import type {
  ArchitectureEdge as ArchEdgeSchema,
  EdgeDirection,
  FocusScopeMode,
  VerticalAspectId
} from "@/lib/architecture/schema";

type MatrixFlowNode = SwimlaneFlowNode | ColumnHeaderFlowNode | ComponentFlowNode;

interface ComputedEdgeRoute {
  sourceHandle: string;
  targetHandle: string;
  routeKind: CorridorRouteKind;
  corridorCoord?: number;
}

/**
 * Tạo độ lệch nhỏ ổn định (deterministic) cho từng cạnh để nhiều cạnh chạy cùng hành lang không bị chồng khít lên nhau.
 */
function deterministicOffset(edgeId: string, spreadPx: number): number {
  let hash = 0;
  for (let i = 0; i < edgeId.length; i++) {
    hash = (hash * 31 + edgeId.charCodeAt(i)) | 0;
  }
  const slots = 5;
  const idx = Math.abs(hash) % slots; // 0..4
  return (idx - 2) * spreadPx;
}

/**
 * Định tuyến thông minh tránh đè qua bất kỳ thẻ ô nào:
 * 1. Cạnh vượt >= 2 cột: đi theo hành lang ngang trống (trên Tầng 1, dưới Tầng 4 hoặc giữa hai tầng).
 * 2. Cạnh cùng cột nhưng phải nhảy qua ô anh em đang xếp chồng: rẽ sang rãnh dọc bên hông cột.
 * 3. Cạnh kề trực tiếp không có vật cản: dùng đường smoothstep mượt.
 */
function computeObstacleFreeRoute(
  edge: ArchEdgeSchema,
  sourcePos: PositionedNode,
  targetPos: PositionedNode,
  allPositioned: PositionedNode[],
  corridors: CorridorGeometry
): ComputedEdgeRoute {
  const colDiff = Math.abs(sourcePos.columnIndex - targetPos.columnIndex);
  const sameColumn = colDiff === 0;

  // Case 1: Cạnh vượt >= 2 cột → dùng hành lang ngang (Horizontal Bus Highway)
  if (colDiff >= 2) {
    const jitter = deterministicOffset(edge.id, 5);
    const minLayer = Math.min(sourcePos.layerOrder, targetPos.layerOrder);
    const maxLayer = Math.max(sourcePos.layerOrder, targetPos.layerOrder);

    // Hai đầu đều ở Tầng 1 (WebAPI) -> đi hẳn trên hành lang trên cùng (Top Bus)
    if (minLayer === 0 && maxLayer === 0) {
      return {
        sourceHandle: "s-top",
        targetHandle: "t-top",
        routeKind: "horizontal-bus",
        corridorCoord: corridors.topBusY + jitter
      };
    }

    // Hai đầu đều ở Tầng 4 (Infrastructure) -> đi hẳn dưới hành lang đáy (Bottom Bus)
    if (minLayer === 3 && maxLayer === 3) {
      return {
        sourceHandle: "s-bottom",
        targetHandle: "t-bottom",
        routeKind: "horizontal-bus",
        corridorCoord: corridors.bottomBusY + jitter
      };
    }

    // Hai đầu ở giữa (Application / Domain hoặc khác tầng) -> chọn hành lang giữa hai tầng gần nhất
    let busKey = "application-domain";
    if (minLayer === 0 && maxLayer <= 1) {
      busKey = "webapi-application";
    } else if (minLayer >= 2) {
      busKey = "domain-infrastructure";
    }
    const busY = (corridors.interLaneBusY[busKey] ?? corridors.topBusY) + jitter;
    const sCy = sourcePos.y + sourcePos.height / 2;
    const tCy = targetPos.y + targetPos.height / 2;

    return {
      sourceHandle: busY < sCy ? "s-top" : "s-bottom",
      targetHandle: busY < tCy ? "t-top" : "t-bottom",
      routeKind: "horizontal-bus",
      corridorCoord: busY
    };
  }

  // Case 2: Cạnh cùng cột nhưng có ô anh em nằm chắn giữa source và target → rẽ ra rãnh dọc bên hông cột
  if (sameColumn) {
    const sCy = sourcePos.y + sourcePos.height / 2;
    const tCy = targetPos.y + targetPos.height / 2;
    const minY = Math.min(sCy, tCy);
    const maxY = Math.max(sCy, tCy);

    const hasIntermediateObstacle = allPositioned.some(
      (p) =>
        p.node.id !== sourcePos.node.id &&
        p.node.id !== targetPos.node.id &&
        p.columnIndex === sourcePos.columnIndex &&
        p.y + p.height / 2 > minY + 10 &&
        p.y + p.height / 2 < maxY - 10
    );

    if (hasIntermediateObstacle) {
      const useLeftGutter = sourcePos.slotIndex % 2 === 0;
      const baseGutter = useLeftGutter
        ? corridors.columnLeftGutterX[sourcePos.node.aspect]
        : corridors.columnRightGutterX[sourcePos.node.aspect];
      const jitter = deterministicOffset(edge.id, 4);

      return {
        sourceHandle: useLeftGutter ? "s-left" : "s-right",
        targetHandle: useLeftGutter ? "t-left" : "t-right",
        routeKind: "vertical-gutter",
        corridorCoord: baseGutter + jitter
      };
    }

    // Cùng cột, không có ô chắn giữa → đi thẳng trên/dưới (tự tạo đường cong S nhẹ vì các tầng đã xếp lệch nhịp!)
    return tCy >= sCy
      ? { sourceHandle: "s-bottom", targetHandle: "t-top", routeKind: "direct" }
      : { sourceHandle: "s-top", targetHandle: "t-bottom", routeKind: "direct" };
  }

  // Case 3: Hai cột liền kề (colDiff === 1)
  const sCx = sourcePos.x + sourcePos.width / 2;
  const sCy = sourcePos.y + sourcePos.height / 2;
  const tCx = targetPos.x + targetPos.width / 2;
  const tCy = targetPos.y + targetPos.height / 2;

  if (Math.abs(tCy - sCy) > 120) {
    return tCy >= sCy
      ? { sourceHandle: "s-bottom", targetHandle: "t-top", routeKind: "direct" }
      : { sourceHandle: "s-top", targetHandle: "t-bottom", routeKind: "direct" };
  }

  return tCx >= sCx
    ? { sourceHandle: "s-right", targetHandle: "t-left", routeKind: "direct" }
    : { sourceHandle: "s-left", targetHandle: "t-right", routeKind: "direct" };
}

function ArchitectureExplorerCanvas() {
  const { fitView } = useReactFlow();

  const [edgeDirection, setEdgeDirection] = useState<EdgeDirection>("runtime");
  const [showCrossCuttingEdges, setShowCrossCuttingEdges] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState<FocusScopeMode>("neighbors");
  const [activeAspectFilter, setActiveAspectFilter] = useState<VerticalAspectId | null>(null);
  const [activeFlowId, setActiveFlowId] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const layout = useMemo(() => computeSwimlaneLayout(ARCHITECTURE_DATASET), []);
  const layerMap = useMemo(
    () => new Map(ARCHITECTURE_DATASET.layers.map((l) => [l.id, l])),
    []
  );
  const aspectMap = useMemo(
    () => new Map(ARCHITECTURE_DATASET.aspects.map((a) => [a.id, a])),
    []
  );
  const nodeMap = useMemo(
    () => new Map(ARCHITECTURE_DATASET.nodes.map((n) => [n.id, n])),
    []
  );
  const positionedMap = useMemo(
    () => new Map(layout.positionedNodes.map((p) => [p.node.id, p])),
    [layout.positionedNodes]
  );

  const flowHighlight = useMemo(() => {
    if (!activeFlowId) {
      return null;
    }
    return computeFlowHighlight(ARCHITECTURE_DATASET, activeFlowId, activeStepIndex);
  }, [activeFlowId, activeStepIndex]);

  const nodeFocus = useMemo(() => {
    if (!selectedNodeId || activeFlowId) {
      return null;
    }
    return computeNodeFocus(ARCHITECTURE_DATASET, selectedNodeId, focusMode, edgeDirection);
  }, [selectedNodeId, activeFlowId, focusMode, edgeDirection]);

  const handleReset = useCallback(() => {
    setSelectedNodeId(null);
    setActiveFlowId(null);
    setActiveStepIndex(null);
    setActiveAspectFilter(null);
    setIsPlaying(false);
    window.setTimeout(() => {
      fitView({ padding: 0.06, duration: 350 });
    }, 40);
  }, [fitView]);

  const handleSelectFlow = useCallback(
    (flowId: string | null) => {
      setIsPlaying(false);
      if (!flowId) {
        setActiveFlowId(null);
        setActiveStepIndex(null);
        window.setTimeout(() => {
          fitView({ padding: 0.06, duration: 320 });
        }, 40);
        return;
      }
      setEdgeDirection("runtime");
      setSelectedNodeId(null);
      setActiveAspectFilter(null);
      setActiveFlowId(flowId);
      setActiveStepIndex(0);

      // Tự động phóng lớn vừa khít các thành phần thuộc luồng để dễ đọc nhãn & số bước
      const hl = computeFlowHighlight(ARCHITECTURE_DATASET, flowId, 0);
      if (hl && hl.activeNodeIds.size > 0) {
        window.setTimeout(() => {
          fitView({
            nodes: Array.from(hl.activeNodeIds).map((id) => ({ id })),
            padding: 0.34,
            duration: 420
          });
        }, 50);
      }
    },
    [fitView]
  );

  const handleSelectAspect = useCallback(
    (aspectId: VerticalAspectId | null) => {
      setIsPlaying(false);
      setActiveFlowId(null);
      setActiveStepIndex(null);
      setSelectedNodeId(null);
      setActiveAspectFilter((prev) => {
        const next = prev === aspectId ? null : aspectId;
        window.setTimeout(() => {
          if (next) {
            const aspectNodes = ARCHITECTURE_DATASET.nodes
              .filter((n) => n.aspect === next)
              .map((n) => ({ id: n.id }));
            if (aspectNodes.length > 0) {
              fitView({ nodes: aspectNodes, padding: 0.28, duration: 380 });
            }
          } else {
            fitView({ padding: 0.06, duration: 320 });
          }
        }, 40);
        return next;
      });
    },
    [fitView]
  );

  const handleToggleColumnAspect = useCallback(
    (aspectId: VerticalAspectId) => {
      handleSelectAspect(aspectId);
    },
    [handleSelectAspect]
  );

  useEffect(() => {
    if (!isPlaying || !flowHighlight) {
      return;
    }

    const totalSteps = flowHighlight.flow.steps.length;
    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => {
        if (prev === null) {
          return 0;
        }
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 3200);

    return () => window.clearInterval(timer);
  }, [isPlaying, flowHighlight]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (event.key === "Escape") {
        handleReset();
        return;
      }

      if (isTyping || !flowHighlight) {
        return;
      }

      const totalSteps = flowHighlight.flow.steps.length;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setIsPlaying(false);
        setActiveStepIndex((prev) =>
          prev === null ? 0 : Math.min(totalSteps - 1, prev + 1)
        );
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIsPlaying(false);
        setActiveStepIndex((prev) => (prev === null ? 0 : Math.max(0, prev - 1)));
      } else if (event.key === " ") {
        event.preventDefault();
        setIsPlaying((prev) => {
          if (!prev && (activeStepIndex === null || activeStepIndex >= totalSteps - 1)) {
            setActiveStepIndex(0);
          }
          return !prev;
        });
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flowHighlight, activeStepIndex, handleReset]);

  const flowNodes = useMemo<MatrixFlowNode[]>(() => {
    const hasFocus = Boolean(flowHighlight || nodeFocus || activeAspectFilter);

    const swimlaneNodes: SwimlaneFlowNode[] = layout.swimlanes.map((lane) => ({
      id: `lane:${lane.layerId}`,
      type: "swimlaneBand",
      position: { x: lane.x, y: lane.y },
      selectable: false,
      draggable: false,
      focusable: false,
      zIndex: -20,
      data: {
        layer: layerMap.get(lane.layerId)!,
        width: lane.width,
        height: lane.height,
        leftRailWidth: LAYOUT_CONSTANTS.LEFT_RAIL_WIDTH
      }
    }));

    const headerNodes: ColumnHeaderFlowNode[] = layout.columnHeaders.map((col) => {
      const aspect = aspectMap.get(col.aspectId)!;
      const isDimmed = Boolean(activeAspectFilter && activeAspectFilter !== col.aspectId);
      return {
        id: `col:${col.aspectId}`,
        type: "columnHeader",
        position: { x: col.x, y: col.y },
        selectable: false,
        draggable: false,
        zIndex: -10,
        data: {
          aspect,
          width: col.width,
          height: col.height,
          isActiveAspect: activeAspectFilter === col.aspectId,
          isDimmed,
          onSelectAspect: handleToggleColumnAspect
        }
      };
    });

    const componentNodes: ComponentFlowNode[] = layout.positionedNodes.map((pos) => {
      const archNode = pos.node;
      let isDimmed = false;
      let isHighlighted = false;
      let isCurrentStepEndpoint = false;

      if (flowHighlight) {
        const inFlow = flowHighlight.activeNodeIds.has(archNode.id);
        isCurrentStepEndpoint =
          flowHighlight.currentSourceId === archNode.id ||
          flowHighlight.currentTargetId === archNode.id;
        isHighlighted = inFlow;
        isDimmed = !inFlow;
      } else if (nodeFocus) {
        const inFocus = nodeFocus.activeNodeIds.has(archNode.id);
        isHighlighted = inFocus;
        isDimmed = !inFocus;
      } else if (activeAspectFilter) {
        const inAspect = archNode.aspect === activeAspectFilter;
        isHighlighted = inAspect;
        isDimmed = !inAspect;
      }

      return {
        id: archNode.id,
        type: "componentCard",
        position: { x: pos.x, y: pos.y },
        draggable: false,
        selectable: true,
        zIndex: isCurrentStepEndpoint ? 30 : isHighlighted || !hasFocus ? 10 : 5,
        data: {
          archNode,
          aspect: aspectMap.get(archNode.aspect)!,
          layer: layerMap.get(archNode.layer)!,
          isDimmed,
          isSelected: selectedNodeId === archNode.id,
          isHighlighted,
          isCurrentStepEndpoint
        }
      };
    });

    return [...swimlaneNodes, ...headerNodes, ...componentNodes];
  }, [
    layout,
    layerMap,
    aspectMap,
    flowHighlight,
    nodeFocus,
    activeAspectFilter,
    selectedNodeId,
    handleToggleColumnAspect
  ]);

  const flowEdges = useMemo<ArchitectureFlowEdge[]>(() => {
    const visibleEdges = ARCHITECTURE_DATASET.edges.filter((edge) => {
      if (flowHighlight) {
        return edge.direction === "runtime";
      }
      if (edge.direction !== edgeDirection) {
        return false;
      }
      if (edge.crossCutting && !showCrossCuttingEdges) {
        if (nodeFocus && nodeFocus.activeEdgeIds.has(edge.id)) {
          return true;
        }
        return false;
      }
      return true;
    });

    return visibleEdges.map((edge) => {
      const sourcePos = positionedMap.get(edge.source)!;
      const targetPos = positionedMap.get(edge.target)!;
      const route = computeObstacleFreeRoute(
        edge,
        sourcePos,
        targetPos,
        layout.positionedNodes,
        layout.corridors
      );

      let isDimmed = false;
      let isHighlighted = false;
      let isCurrentStep = false;
      let stepOrders: number[] = [];

      if (flowHighlight) {
        const inFlow = flowHighlight.activeEdgeIds.has(edge.id);
        isCurrentStep = flowHighlight.currentEdgeId === edge.id;
        stepOrders = flowHighlight.edgeStepOrders.get(edge.id) ?? [];
        isHighlighted = inFlow;
        isDimmed = !inFlow;
      } else if (nodeFocus) {
        const inFocus = nodeFocus.activeEdgeIds.has(edge.id);
        isHighlighted = inFocus;
        isDimmed = !inFocus;
      } else if (activeAspectFilter) {
        const srcNode = nodeMap.get(edge.source);
        const tgtNode = nodeMap.get(edge.target);
        const inAspect =
          srcNode?.aspect === activeAspectFilter || tgtNode?.aspect === activeAspectFilter;
        isHighlighted = inAspect;
        isDimmed = !inAspect;
      }

      const markerColor = isCurrentStep
        ? "#0F766E"
        : isHighlighted
          ? edge.direction === "static"
            ? "#B45309"
            : "#0F766E"
          : "#6B7280";

      return {
        id: edge.id,
        type: "architectureEdge",
        source: edge.source,
        target: edge.target,
        sourceHandle: route.sourceHandle,
        targetHandle: route.targetHandle,
        zIndex: isCurrentStep ? 40 : isHighlighted ? 20 : 1,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 15,
          height: 15,
          color: markerColor
        },
        data: {
          label: edge.label,
          relation: edge.relation,
          direction: edge.direction,
          crossCutting: edge.crossCutting,
          isDimmed,
          isHighlighted,
          isCurrentStep,
          stepOrders,
          routeKind: route.routeKind,
          corridorCoord: route.corridorCoord
        }
      };
    });
  }, [
    edgeDirection,
    showCrossCuttingEdges,
    flowHighlight,
    nodeFocus,
    activeAspectFilter,
    positionedMap,
    layout.positionedNodes,
    layout.corridors,
    nodeMap
  ]);

  const selectedArchNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const relatedFlowsForSelected = useMemo(() => {
    if (!selectedNodeId) {
      return [];
    }
    return getFlowsPassingThroughNode(ARCHITECTURE_DATASET, selectedNodeId);
  }, [selectedNodeId]);

  const currentStep =
    flowHighlight && activeStepIndex !== null
      ? flowHighlight.flow.steps[activeStepIndex] ?? null
      : null;

  const handleNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (node.type !== "componentCard") {
      return;
    }
    setIsPlaying(false);
    setActiveFlowId(null);
    setActiveStepIndex(null);
    setActiveAspectFilter(null);
    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
  }, []);

  const handlePaneClick = useCallback(() => {
    if (selectedNodeId || activeFlowId || activeAspectFilter) {
      setSelectedNodeId(null);
      setActiveFlowId(null);
      setActiveStepIndex(null);
      setActiveAspectFilter(null);
      setIsPlaying(false);
    }
  }, [selectedNodeId, activeFlowId, activeAspectFilter]);

  return (
    <div className="flex flex-col overflow-x-clip">
      {/* Compact Editorial Top Header Band (fits 1280×800 without clipping playback bar) */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)] sm:inline-flex">
              <Workflow className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
                Kiến Trúc Backend The Ecosystem
              </h1>
              <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                Ma trận Lai 4 tầng Clean Architecture × 7 Khía cạnh MECE — Bấm ô để xem chi tiết hoặc chọn kịch bản chạy từng bước.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {ARCHITECTURE_DATASET.layers.length} Tầng
            </span>
            <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono font-semibold text-[var(--text-primary)]">
              7 MECE + CC
            </span>
            <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono font-semibold text-[var(--text-primary)]">
              {ARCHITECTURE_DATASET.nodes.length} Thành phần
            </span>
            <span className="rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--accent-primary)]">
              {ARCHITECTURE_DATASET.flows.length} Kịch bản
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Workspace Area — fits cleanly in remaining viewport height */}
      <div className="relative flex min-h-[620px] flex-col overflow-hidden lg:h-[calc(100vh-8.25rem)] lg:flex-row">
        {/* Left Scenario Sidebar */}
        {sidebarOpen ? (
          <ScenarioSidebar
            flows={ARCHITECTURE_DATASET.flows}
            aspects={ARCHITECTURE_DATASET.aspects}
            activeFlowId={activeFlowId}
            activeAspectFilter={activeAspectFilter}
            onSelectFlow={handleSelectFlow}
            onSelectAspectFilter={handleSelectAspect}
          />
        ) : null}

        {/* Center Column: Toolbar + React Flow Canvas + Docked Bottom Playback Panel */}
        <div className="relative flex min-w-0 flex-1 flex-col bg-[var(--bg-canvas)]">
          {/* Canvas Toolbar */}
          <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-1.5 backdrop-blur-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                title={sidebarOpen ? "Ẩn bảng kịch bản" : "Hiện bảng kịch bản"}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <PanelLeft className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{sidebarOpen ? "Ẩn kịch bản" : "Mở kịch bản"}</span>
              </button>

              <div
                role="group"
                aria-label="Chế độ đường nối"
                className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
              >
                <button
                  type="button"
                  data-testid="arch-mode-runtime"
                  onClick={() => setEdgeDirection("runtime")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    edgeDirection === "runtime"
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <GitFork className="h-3.5 w-3.5" />
                  <span>Runtime Calls</span>
                </button>
                <button
                  type="button"
                  data-testid="arch-mode-static"
                  onClick={() => {
                    setActiveFlowId(null);
                    setActiveStepIndex(null);
                    setIsPlaying(false);
                    setEdgeDirection("static");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    edgeDirection === "static"
                      ? "bg-amber-700 text-white dark:bg-amber-600"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Static DIP</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowCrossCuttingEdges((prev) => !prev)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  showCrossCuttingEdges
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {showCrossCuttingEdges ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                <span>Cross-Cutting</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fitView({ padding: 0.06, duration: 300 })}
                title="Thu gọn toàn bộ sơ đồ vừa màn hình"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Vừa khung</span>
              </button>

              {selectedNodeId || activeFlowId || activeAspectFilter ? (
                <button
                  type="button"
                  onClick={handleReset}
                  data-testid="arch-reset-button"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--accent-primary)] bg-[var(--accent-soft)] px-2.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Tổng quan (Esc)</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* React Flow Interactive Canvas */}
          <div className="relative min-h-[340px] flex-1">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={ARCHITECTURE_NODE_TYPES}
              edgeTypes={ARCHITECTURE_EDGE_TYPES}
              onNodeClick={handleNodeClick}
              onPaneClick={handlePaneClick}
              fitView
              fitViewOptions={{ padding: 0.06 }}
              minZoom={0.25}
              maxZoom={1.7}
              nodesDraggable={false}
              nodesConnectable={false}
              proOptions={{ hideAttribution: true }}
              className="arch-reactflow"
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={22}
                size={1.2}
                color="var(--border-strong)"
              />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap
                position="bottom-right"
                pannable
                zoomable
                className="!hidden md:!block"
                style={{ width: 150, height: 96 }}
                nodeColor={(n) => {
                  if (n.type !== "componentCard") {
                    return "transparent";
                  }
                  const data = n.data as ComponentFlowNode["data"];
                  return data.isDimmed ? "rgba(148,163,184,0.2)" : data.aspect.accentHex;
                }}
              />
            </ReactFlow>
          </div>

          {/* Docked Bottom Step-by-Step Playback Panel (never covers Layer 4 or clips off-screen!) */}
          {flowHighlight ? (
            <div
              data-testid="arch-playback-bar"
              className="z-20 border-t border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.05)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-md bg-[var(--accent-primary)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-on-primary)]">
                    {flowHighlight.flow.code}
                  </span>
                  <p className="truncate text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                    {flowHighlight.flow.name}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Bước trước"
                    disabled={activeStepIndex === null || activeStepIndex <= 0}
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveStepIndex((prev) =>
                        prev === null ? 0 : Math.max(0, prev - 1)
                      );
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={isPlaying ? "Tạm dừng" : "Chạy tự động"}
                    onClick={() => {
                      const total = flowHighlight.flow.steps.length;
                      setIsPlaying((prev) => {
                        if (!prev && (activeStepIndex === null || activeStepIndex >= total - 1)) {
                          setActiveStepIndex(0);
                        }
                        return !prev;
                      });
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2.5 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? "Dừng" : "Chạy"}</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Bước tiếp theo"
                    disabled={
                      activeStepIndex !== null &&
                      activeStepIndex >= flowHighlight.flow.steps.length - 1
                    }
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveStepIndex((prev) =>
                        prev === null
                          ? 0
                          : Math.min(flowHighlight.flow.steps.length - 1, prev + 1)
                      );
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveStepIndex(null);
                    }}
                    className={`ml-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                      activeStepIndex === null
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    Toàn luồng
                  </button>

                  <button
                    type="button"
                    aria-label="Đóng kịch bản"
                    onClick={() => handleSelectFlow(null)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Step Pills */}
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {flowHighlight.flow.steps.map((step, idx) => {
                  const isCurrent = activeStepIndex === idx;
                  return (
                    <button
                      key={`${step.order}-${step.edgeId}`}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setActiveStepIndex(idx);
                      }}
                      className={`inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold transition-colors ${
                        isCurrent
                          ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                          : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
                      }`}
                    >
                      {step.order}
                    </button>
                  );
                })}
                <span className="ml-auto hidden font-mono text-[10px] text-[var(--text-muted)] xl:inline">
                  ← / → chuyển bước · Space chạy/dừng · Esc thoát
                </span>
              </div>

              {/* Technical Action + Beginner-Friendly Explanation */}
              <div className="mt-2 grid gap-2 md:grid-cols-12">
                {currentStep ? (
                  <>
                    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-2 md:col-span-6">
                      <p className="text-xs font-semibold leading-snug text-[var(--text-primary)]">
                        <span className="mr-1.5 font-mono font-bold text-[var(--accent-primary)]">
                          Bước {currentStep.order}/{flowHighlight.flow.steps.length}:
                        </span>
                        {currentStep.action}
                      </p>
                      {currentStep.payload ? (
                        <p className="mt-1 truncate font-mono text-[10.5px] text-[var(--text-secondary)]" title={currentStep.payload}>
                          ↳ {currentStep.payload}
                        </p>
                      ) : null}
                    </div>

                    <div
                      data-testid="arch-beginner-note"
                      className="flex items-start gap-2 rounded-lg border border-teal-300/60 bg-[var(--accent-soft)]/80 px-3 py-2 md:col-span-6 dark:border-teal-800/70"
                    >
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                      <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                        <span className="font-bold text-[var(--accent-primary)]">
                          Gọi để làm gì?{" "}
                        </span>
                        {currentStep.beginnerNote}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-2 md:col-span-12">
                    <p className="text-xs text-[var(--text-secondary)]">
                      {flowHighlight.flow.summary} — Bấm từng số bước hoặc nhấn{" "}
                      <span className="font-semibold text-[var(--accent-primary)]">Chạy</span> để xem
                      giải thích chi tiết từng bước dành cho người mới.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Slide-Over Inspector Drawer (overlay on 1280px so canvas never gets squeezed; docked on 2xl+) */}
        {selectedArchNode && nodeFocus ? (
          <div className="z-30 lg:absolute lg:top-0 lg:right-0 lg:bottom-0 lg:shadow-xl 2xl:static 2xl:shadow-none">
            <InspectorDrawer
              node={selectedArchNode}
              layer={layerMap.get(selectedArchNode.layer)!}
              aspect={aspectMap.get(selectedArchNode.aspect)!}
              focusMode={focusMode}
              upstreamCount={nodeFocus.upstreamCount}
              downstreamCount={nodeFocus.downstreamCount}
              relatedFlows={relatedFlowsForSelected}
              onChangeFocusMode={setFocusMode}
              onSelectFlow={(flowId) => handleSelectFlow(flowId)}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ArchitectureExplorer() {
  return (
    <ReactFlowProvider>
      <ArchitectureExplorerCanvas />
    </ReactFlowProvider>
  );
}
