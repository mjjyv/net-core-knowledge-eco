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
  FileCode2,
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
  type ArchitectureFlowEdge
} from "@/components/architecture/ArchitectureEdge";
import {
  ARCHITECTURE_NODE_TYPES,
  type ColumnHeaderFlowNode,
  type ComponentFlowNode,
  type SwimlaneFlowNode
} from "@/components/architecture/ArchitectureNodes";
import { InspectorDrawer } from "@/components/architecture/InspectorDrawer";
import { ScenarioSidebar } from "@/components/architecture/ScenarioSidebar";
import { StepDetailPanel } from "@/components/architecture/StepDetailPanel";
import { ARCHITECTURE_DATASET } from "@/lib/architecture/architecture-data";
import { computeAllEdgeRoutes } from "@/lib/architecture/edge-router";
import {
  computeFlowHighlight,
  computeNodeFocus,
  computeSwimlaneLayout,
  getFlowsPassingThroughNode,
  LAYOUT_CONSTANTS
} from "@/lib/architecture/graph-engine";
import type {
  EdgeDirection,
  FocusScopeMode,
  VerticalAspectId
} from "@/lib/architecture/schema";
import { resolveStepCodeDetail } from "@/lib/architecture/step-code-details";

type MatrixFlowNode = SwimlaneFlowNode | ColumnHeaderFlowNode | ComponentFlowNode;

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
  const [stepPanelOpen, setStepPanelOpen] = useState(true);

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
  const edgeMap = useMemo(
    () => new Map(ARCHITECTURE_DATASET.edges.map((e) => [e.id, e])),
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
      setStepPanelOpen(true);

      const hl = computeFlowHighlight(ARCHITECTURE_DATASET, flowId, 0);
      if (hl && hl.activeNodeIds.size > 0) {
        window.setTimeout(() => {
          fitView({
            nodes: Array.from(hl.activeNodeIds).map((id) => ({ id })),
            padding: 0.3,
            duration: 420
          });
        }, 60);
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
      let currentStepRole: "source" | "target" | null = null;

      if (flowHighlight) {
        const inFlow = flowHighlight.activeNodeIds.has(archNode.id);
        if (flowHighlight.currentSourceId === archNode.id) {
          currentStepRole = "source";
        } else if (flowHighlight.currentTargetId === archNode.id) {
          currentStepRole = "target";
        }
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
        zIndex: currentStepRole ? 35 : isHighlighted || !hasFocus ? 10 : 5,
        data: {
          archNode,
          aspect: aspectMap.get(archNode.aspect)!,
          layer: layerMap.get(archNode.layer)!,
          isDimmed,
          isSelected: selectedNodeId === archNode.id,
          isHighlighted,
          currentStepRole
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

  // Định tuyến phân làn thông minh trên toàn bộ các cạnh đang hiển thị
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

    // Tính lộ trình tối ưu (ưu tiên tách làn trên tập cạnh active nếu đang xem luồng/focus)
    const routeSet = flowHighlight
      ? visibleEdges.filter((e) => flowHighlight.activeEdgeIds.has(e.id))
      : visibleEdges;

    const activeRoutes = computeAllEdgeRoutes(
      routeSet,
      positionedMap,
      layout.positionedNodes,
      layout.corridors
    );
    const fallbackRoutes = flowHighlight
      ? computeAllEdgeRoutes(
          visibleEdges.filter((e) => !flowHighlight.activeEdgeIds.has(e.id)),
          positionedMap,
          layout.positionedNodes,
          layout.corridors
        )
      : activeRoutes;

    const hasActiveStep = Boolean(flowHighlight && activeStepIndex !== null);

    return visibleEdges.map((edge) => {
      const route = activeRoutes.get(edge.id) ?? fallbackRoutes.get(edge.id)!;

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
        ? "#D97706"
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
        zIndex: isCurrentStep ? 60 : isHighlighted ? 20 : 1,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: isCurrentStep ? 17 : 14,
          height: isCurrentStep ? 17 : 14,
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
          hasActiveStep,
          stepOrders,
          routeKind: route.routeKind,
          corridorCoord: route.corridorCoord,
          labelRatio: route.labelRatio
        }
      };
    });
  }, [
    edgeDirection,
    showCrossCuttingEdges,
    flowHighlight,
    activeStepIndex,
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

  const currentStepDetail = useMemo(() => {
    if (!flowHighlight || !currentStep) {
      return null;
    }
    const edge = edgeMap.get(currentStep.edgeId);
    const sourceNode = edge ? nodeMap.get(edge.source) : undefined;
    const targetNode = edge ? nodeMap.get(edge.target) : undefined;
    return {
      codeDetail: resolveStepCodeDetail(
        flowHighlight.flow.id,
        currentStep,
        edge,
        sourceNode,
        targetNode
      ),
      sourceNode,
      targetNode
    };
  }, [flowHighlight, currentStep, edgeMap, nodeMap]);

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

  const handleInspectNodeFromStep = useCallback((nodeId: string) => {
    setIsPlaying(false);
    setActiveFlowId(null);
    setActiveStepIndex(null);
    setSelectedNodeId(nodeId);
  }, []);

  return (
    <div className="flex w-full max-w-full flex-col overflow-x-clip">
      {/* Compact Editorial Top Header Band */}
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

      {/* Interactive Workspace Area — strict w-full max-w-full overflow-hidden so zero horizontal overflow at 1280px */}
      <div className="relative flex min-h-[620px] w-full max-w-full flex-col overflow-hidden lg:h-[calc(100vh-8.25rem)] lg:flex-row">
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
        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-canvas)]">
          {/* Canvas Toolbar */}
          <div className="z-20 flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-1.5 backdrop-blur-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                title={sidebarOpen ? "Ẩn bảng kịch bản" : "Hiện bảng kịch bản"}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    edgeDirection === "runtime"
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <GitFork className="h-3.5 w-3.5" />
                  <span>Runtime</span>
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
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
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
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors ${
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
              {flowHighlight && currentStep && !stepPanelOpen ? (
                <button
                  type="button"
                  onClick={() => setStepPanelOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-400/70 bg-amber-50 px-2 text-xs font-semibold text-amber-800 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>File & Hàm</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => fitView({ padding: 0.06, duration: 300 })}
                title="Thu gọn toàn bộ sơ đồ vừa màn hình"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Vừa khung</span>
              </button>

              {selectedNodeId || activeFlowId || activeAspectFilter ? (
                <button
                  type="button"
                  onClick={handleReset}
                  data-testid="arch-reset-button"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--accent-primary)] bg-[var(--accent-soft)] px-2 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Esc</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* React Flow Interactive Canvas */}
          <div className="relative min-h-[320px] min-w-0 flex-1">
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
                style={{ width: 140, height: 88 }}
                nodeColor={(n) => {
                  if (n.type !== "componentCard") {
                    return "transparent";
                  }
                  const data = n.data as ComponentFlowNode["data"];
                  if (data.currentStepRole) {
                    return "#D97706";
                  }
                  return data.isDimmed ? "rgba(148,163,184,0.2)" : data.aspect.accentHex;
                }}
              />
            </ReactFlow>
          </div>

          {/* Docked Bottom Step-by-Step Playback Panel */}
          {flowHighlight ? (
            <div
              data-testid="arch-playback-bar"
              className="z-20 min-w-0 border-t border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.05)]"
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

                <div className="flex shrink-0 items-center gap-1">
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

              {/* Step Pills — active step colored Amber to match active arrow! */}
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
                          ? "bg-amber-600 text-white ring-2 ring-amber-200 dark:bg-amber-500 dark:text-slate-950 dark:ring-amber-900"
                          : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-amber-500"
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

              {/* Technical Action + Beginner-Friendly Explanation (min-w-0 prevents any grid overflow!) */}
              <div className="mt-2 grid min-w-0 gap-2 md:grid-cols-12">
                {currentStep ? (
                  <>
                    <div className="min-w-0 rounded-lg border border-amber-300/70 bg-amber-50/45 px-3 py-2 md:col-span-6 dark:border-amber-700/50 dark:bg-amber-950/20">
                      <p className="text-xs font-semibold leading-snug text-[var(--text-primary)]">
                        <span className="mr-1.5 font-mono font-bold text-amber-700 dark:text-amber-400">
                          Bước {currentStep.order}/{flowHighlight.flow.steps.length}:
                        </span>
                        {currentStep.action}
                      </p>
                      {currentStep.payload ? (
                        <p
                          className="mt-1 truncate font-mono text-[10.5px] text-[var(--text-secondary)]"
                          title={currentStep.payload}
                        >
                          ↳ {currentStep.payload}
                        </p>
                      ) : null}
                    </div>

                    <div
                      data-testid="arch-beginner-note"
                      className="flex min-w-0 items-start gap-2 rounded-lg border border-teal-300/60 bg-[var(--accent-soft)]/80 px-3 py-2 md:col-span-6 dark:border-teal-800/70"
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
                  <div className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-2 md:col-span-12">
                    <p className="text-xs text-[var(--text-secondary)]">
                      {flowHighlight.flow.summary} — Bấm từng số bước hoặc nhấn{" "}
                      <span className="font-semibold text-[var(--accent-primary)]">Chạy</span> để xem
                      tệp mã nguồn, phương thức xử lý và giải thích dành cho người mới.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Panel: Step Code Detail Panel (when stepping through a flow) OR Node Inspector Drawer */}
        {flowHighlight && currentStep && currentStepDetail && stepPanelOpen ? (
          <StepDetailPanel
            flow={flowHighlight.flow}
            step={currentStep}
            codeDetail={currentStepDetail.codeDetail}
            sourceNode={currentStepDetail.sourceNode}
            targetNode={currentStepDetail.targetNode}
            onInspectNode={handleInspectNodeFromStep}
            onClose={() => setStepPanelOpen(false)}
          />
        ) : selectedArchNode && nodeFocus ? (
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
