import type {
  ArchitectureDataset,
  ArchitectureEdge,
  ArchitectureFlow,
  ArchitectureLayerId,
  ArchitectureNode,
  EdgeDirection,
  FocusScopeMode,
  VerticalAspectId
} from "./schema";

export interface DatasetValidationResult {
  valid: boolean;
  errors: string[];
}

export interface NodeFocusResult {
  activeNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
  upstreamCount: number;
  downstreamCount: number;
}

export interface FlowHighlightResult {
  flow: ArchitectureFlow;
  activeNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
  edgeStepOrders: Map<string, number[]>;
  currentEdgeId: string | null;
  currentSourceId: string | null;
  currentTargetId: string | null;
}

export interface SwimlaneBox {
  layerId: ArchitectureLayerId;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ColumnHeaderBox {
  aspectId: VerticalAspectId;
  x: number;
  y: number;
  width: number;
  height: number;
  gutterLeftX: number;
  gutterRightX: number;
}

export interface PositionedNode {
  node: ArchitectureNode;
  x: number;
  y: number;
  width: number;
  height: number;
  columnIndex: number;
  layerOrder: number;
  slotIndex: number;
  cellCount: number;
}

export interface CorridorGeometry {
  topBusY: number;
  bottomBusY: number;
  interLaneBusY: Record<string, number>;
  columnLeftGutterX: Record<VerticalAspectId, number>;
  columnRightGutterX: Record<VerticalAspectId, number>;
}

export interface SwimlaneLayoutResult {
  totalWidth: number;
  totalHeight: number;
  swimlanes: SwimlaneBox[];
  columnHeaders: ColumnHeaderBox[];
  positionedNodes: PositionedNode[];
  corridors: CorridorGeometry;
}

export const LAYOUT_CONSTANTS = {
  LEFT_RAIL_WIDTH: 224,
  HEADER_HEIGHT: 74,
  TOP_BUS_HEIGHT: 52,
  BOTTOM_BUS_HEIGHT: 52,
  COLUMN_WIDTH: 296,
  COLUMN_GAP: 28,
  CROSSCUTTING_EXTRA_GAP: 34,
  NODE_WIDTH: 220,
  NODE_HEIGHT: 82,
  NODE_STACK_GAP: 22,
  LANE_PADDING_Y: 26,
  LANE_GAP: 46
} as const;

/**
 * Độ lệch ngang (stagger) theo từng tầng giúp các ô không xếp thẳng tắp một đường dọc đơn điệu
 * và mở rộng khoảng trống tự nhiên cho các đường nối rẽ nhánh.
 */
const LAYER_STAGGER_OFFSET_X: Record<ArchitectureLayerId, number> = {
  webapi: -22,
  application: 22,
  domain: -18,
  infrastructure: 20
};

/**
 * Khi một ô (layer, aspect) có từ 2–3 thành phần xếp chồng, lệch ngang nhẹ từng slot
 * để các cạnh dọc không bao giờ chạy đè lên thẻ anh em trong cùng cột.
 */
function computeSlotOffsetX(slotIndex: number, cellCount: number): number {
  if (cellCount <= 1) {
    return 0;
  }
  if (cellCount === 2) {
    return slotIndex === 0 ? -16 : 16;
  }
  // 3 stacked nodes: gentle wave (-18, +18, -14)
  return slotIndex === 0 ? -18 : slotIndex === 1 ? 18 : -14;
}

export function validateArchitectureDataset(dataset: ArchitectureDataset): DatasetValidationResult {
  const errors: string[] = [];

  const layerIds = new Set(dataset.layers.map((l) => l.id));
  const aspectIds = new Set(dataset.aspects.map((a) => a.id));
  const nodeIds = new Set<string>();
  const edgeMap = new Map<string, ArchitectureEdge>();
  const flowIds = new Set<string>();

  for (const node of dataset.nodes) {
    if (nodeIds.has(node.id)) {
      errors.push(`Duplicate node id: ${node.id}`);
    }
    nodeIds.add(node.id);

    if (!layerIds.has(node.layer)) {
      errors.push(`Node ${node.id} references unknown layer: ${node.layer}`);
    }
    if (!aspectIds.has(node.aspect)) {
      errors.push(`Node ${node.id} references unknown aspect: ${node.aspect}`);
    }
  }

  for (const edge of dataset.edges) {
    if (edgeMap.has(edge.id)) {
      errors.push(`Duplicate edge id: ${edge.id}`);
    }
    edgeMap.set(edge.id, edge);

    if (!nodeIds.has(edge.source)) {
      errors.push(`Edge ${edge.id} references unknown source node: ${edge.source}`);
    }
    if (!nodeIds.has(edge.target)) {
      errors.push(`Edge ${edge.id} references unknown target node: ${edge.target}`);
    }
  }

  for (const flow of dataset.flows) {
    if (flowIds.has(flow.id)) {
      errors.push(`Duplicate flow id: ${flow.id}`);
    }
    flowIds.add(flow.id);

    if (!aspectIds.has(flow.aspect)) {
      errors.push(`Flow ${flow.id} references unknown aspect: ${flow.aspect}`);
    }
    if (flow.steps.length === 0) {
      errors.push(`Flow ${flow.id} has no steps`);
    }

    for (const step of flow.steps) {
      if (!edgeMap.has(step.edgeId)) {
        errors.push(`Flow ${flow.id} step ${step.order} references unknown edgeId: ${step.edgeId}`);
      }
      if (!step.beginnerNote || step.beginnerNote.trim().length < 10) {
        errors.push(`Flow ${flow.id} step ${step.order} is missing beginnerNote`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function computeNodeFocus(
  dataset: ArchitectureDataset,
  nodeId: string,
  mode: FocusScopeMode,
  direction: EdgeDirection
): NodeFocusResult {
  const edges = dataset.edges.filter((e) => e.direction === direction);
  const outgoing = new Map<string, ArchitectureEdge[]>();
  const incoming = new Map<string, ArchitectureEdge[]>();

  for (const edge of edges) {
    const outList = outgoing.get(edge.source) ?? [];
    outList.push(edge);
    outgoing.set(edge.source, outList);

    const inList = incoming.get(edge.target) ?? [];
    inList.push(edge);
    incoming.set(edge.target, inList);
  }

  const activeNodeIds = new Set<string>([nodeId]);
  const activeEdgeIds = new Set<string>();
  const upstreamNodes = new Set<string>();
  const downstreamNodes = new Set<string>();

  const collectDirectional = (
    startId: string,
    adjacency: Map<string, ArchitectureEdge[]>,
    nextNodeSelector: (edge: ArchitectureEdge) => string,
    maxDepth: number,
    bucket: Set<string>,
    recordActive: boolean
  ) => {
    const visited = new Set<string>([startId]);
    const queue: Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.depth >= maxDepth) {
        continue;
      }

      for (const edge of adjacency.get(current.id) ?? []) {
        const nextId = nextNodeSelector(edge);
        if (recordActive) {
          activeEdgeIds.add(edge.id);
          activeNodeIds.add(nextId);
        }
        bucket.add(nextId);

        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push({ id: nextId, depth: current.depth + 1 });
        }
      }
    }
  };

  collectDirectional(nodeId, incoming, (e) => e.source, 10, upstreamNodes, false);
  collectDirectional(nodeId, outgoing, (e) => e.target, 10, downstreamNodes, false);

  if (mode === "neighbors") {
    collectDirectional(nodeId, incoming, (e) => e.source, 1, new Set(), true);
    collectDirectional(nodeId, outgoing, (e) => e.target, 1, new Set(), true);
  } else if (mode === "upstream") {
    collectDirectional(nodeId, incoming, (e) => e.source, 10, new Set(), true);
  } else if (mode === "downstream") {
    collectDirectional(nodeId, outgoing, (e) => e.target, 10, new Set(), true);
  } else {
    collectDirectional(nodeId, incoming, (e) => e.source, 10, new Set(), true);
    collectDirectional(nodeId, outgoing, (e) => e.target, 10, new Set(), true);
  }

  return {
    activeNodeIds,
    activeEdgeIds,
    upstreamCount: upstreamNodes.size,
    downstreamCount: downstreamNodes.size
  };
}

export function computeFlowHighlight(
  dataset: ArchitectureDataset,
  flowId: string,
  activeStepIndex: number | null
): FlowHighlightResult | null {
  const flow = dataset.flows.find((f) => f.id === flowId);
  if (!flow) {
    return null;
  }

  const edgeById = new Map(dataset.edges.map((e) => [e.id, e]));
  const activeNodeIds = new Set<string>();
  const activeEdgeIds = new Set<string>();
  const edgeStepOrders = new Map<string, number[]>();

  for (const step of flow.steps) {
    const edge = edgeById.get(step.edgeId);
    if (!edge) {
      continue;
    }

    activeEdgeIds.add(edge.id);
    activeNodeIds.add(edge.source);
    activeNodeIds.add(edge.target);

    const orders = edgeStepOrders.get(edge.id) ?? [];
    orders.push(step.order);
    edgeStepOrders.set(edge.id, orders);
  }

  let currentEdgeId: string | null = null;
  let currentSourceId: string | null = null;
  let currentTargetId: string | null = null;

  if (activeStepIndex !== null && activeStepIndex >= 0 && activeStepIndex < flow.steps.length) {
    const step = flow.steps[activeStepIndex];
    const edge = step ? edgeById.get(step.edgeId) : undefined;
    if (edge) {
      currentEdgeId = edge.id;
      currentSourceId = edge.source;
      currentTargetId = edge.target;
    }
  }

  return {
    flow,
    activeNodeIds,
    activeEdgeIds,
    edgeStepOrders,
    currentEdgeId,
    currentSourceId,
    currentTargetId
  };
}

export function getFlowsPassingThroughNode(
  dataset: ArchitectureDataset,
  nodeId: string
): ArchitectureFlow[] {
  const edgeById = new Map(dataset.edges.map((e) => [e.id, e]));
  return dataset.flows.filter((flow) =>
    flow.steps.some((step) => {
      const edge = edgeById.get(step.edgeId);
      return edge ? edge.source === nodeId || edge.target === nodeId : false;
    })
  );
}

export function computeSwimlaneLayout(dataset: ArchitectureDataset): SwimlaneLayoutResult {
  const {
    LEFT_RAIL_WIDTH,
    HEADER_HEIGHT,
    TOP_BUS_HEIGHT,
    BOTTOM_BUS_HEIGHT,
    COLUMN_WIDTH,
    COLUMN_GAP,
    CROSSCUTTING_EXTRA_GAP,
    NODE_WIDTH,
    NODE_HEIGHT,
    NODE_STACK_GAP,
    LANE_PADDING_Y,
    LANE_GAP
  } = LAYOUT_CONSTANTS;

  const sortedLayers = [...dataset.layers].sort((a, b) => a.order - b.order);
  const sortedAspects = [...dataset.aspects].sort((a, b) => a.order - b.order);

  const aspectXMap = new Map<VerticalAspectId, number>();
  const aspectOrderMap = new Map<VerticalAspectId, number>();
  const columnLeftGutterX = {} as Record<VerticalAspectId, number>;
  const columnRightGutterX = {} as Record<VerticalAspectId, number>;

  let cursorX = LEFT_RAIL_WIDTH + COLUMN_GAP;
  const columnHeaders: ColumnHeaderBox[] = [];

  sortedAspects.forEach((aspect, colIdx) => {
    if (aspect.isCrossCutting) {
      cursorX += CROSSCUTTING_EXTRA_GAP;
    }
    const gutterLeftX = cursorX - Math.floor(COLUMN_GAP / 2);
    const gutterRightX = cursorX + COLUMN_WIDTH + Math.floor(COLUMN_GAP / 2);

    aspectXMap.set(aspect.id, cursorX);
    aspectOrderMap.set(aspect.id, colIdx);
    columnLeftGutterX[aspect.id] = gutterLeftX;
    columnRightGutterX[aspect.id] = gutterRightX;

    columnHeaders.push({
      aspectId: aspect.id,
      x: cursorX,
      y: 0,
      width: COLUMN_WIDTH,
      height: HEADER_HEIGHT,
      gutterLeftX,
      gutterRightX
    });

    cursorX += COLUMN_WIDTH + COLUMN_GAP;
  });

  const totalWidth = cursorX + 18;

  const cellNodes = new Map<string, ArchitectureNode[]>();
  for (const node of dataset.nodes) {
    const key = `${node.layer}:${node.aspect}`;
    const list = cellNodes.get(key) ?? [];
    list.push(node);
    cellNodes.set(key, list);
  }
  for (const list of cellNodes.values()) {
    list.sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
  }

  // Reserve a dedicated unobstructed Top Bus Highway between column headers and Layer 1
  const topBusY = HEADER_HEIGHT + Math.floor(TOP_BUS_HEIGHT / 2);
  let cursorY = HEADER_HEIGHT + TOP_BUS_HEIGHT;
  const swimlanes: SwimlaneBox[] = [];
  const positionedNodes: PositionedNode[] = [];
  const interLaneBusY: Record<string, number> = {};

  sortedLayers.forEach((layer, layerIdx) => {
    let maxSlotsInLayer = 1;
    for (const aspect of sortedAspects) {
      const count = cellNodes.get(`${layer.id}:${aspect.id}`)?.length ?? 0;
      if (count > maxSlotsInLayer) {
        maxSlotsInLayer = count;
      }
    }

    const laneHeight =
      LANE_PADDING_Y * 2 +
      maxSlotsInLayer * NODE_HEIGHT +
      Math.max(0, maxSlotsInLayer - 1) * NODE_STACK_GAP;

    swimlanes.push({
      layerId: layer.id,
      x: 0,
      y: cursorY,
      width: totalWidth,
      height: laneHeight
    });

    const layerStaggerX = LAYER_STAGGER_OFFSET_X[layer.id] ?? 0;

    for (const aspect of sortedAspects) {
      const nodesInCell = cellNodes.get(`${layer.id}:${aspect.id}`) ?? [];
      if (nodesInCell.length === 0) {
        continue;
      }

      const colX = aspectXMap.get(aspect.id)!;
      const colCenterOffset = Math.floor((COLUMN_WIDTH - NODE_WIDTH) / 2);
      const totalStackHeight =
        nodesInCell.length * NODE_HEIGHT + Math.max(0, nodesInCell.length - 1) * NODE_STACK_GAP;
      const startY = cursorY + Math.floor((laneHeight - totalStackHeight) / 2);

      nodesInCell.forEach((node, idx) => {
        const slotStaggerX = computeSlotOffsetX(idx, nodesInCell.length);
        // Clamp offset cleanly inside the column bounds so cards never bleed into neighboring columns
        const maxShift = Math.floor((COLUMN_WIDTH - NODE_WIDTH) / 2) - 8;
        const combinedShift = Math.max(-maxShift, Math.min(maxShift, layerStaggerX + slotStaggerX));

        positionedNodes.push({
          node,
          x: colX + colCenterOffset + combinedShift,
          y: startY + idx * (NODE_HEIGHT + NODE_STACK_GAP),
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
          columnIndex: aspectOrderMap.get(aspect.id)!,
          layerOrder: layer.order,
          slotIndex: idx,
          cellCount: nodesInCell.length
        });
      });
    }

    const laneBottom = cursorY + laneHeight;
    if (layerIdx < sortedLayers.length - 1) {
      const nextLayer = sortedLayers[layerIdx + 1]!;
      interLaneBusY[`${layer.id}-${nextLayer.id}`] = laneBottom + Math.floor(LANE_GAP / 2);
      cursorY = laneBottom + LANE_GAP;
    } else {
      cursorY = laneBottom;
    }
  });

  const bottomBusY = cursorY + Math.floor(BOTTOM_BUS_HEIGHT / 2);
  const totalHeight = cursorY + BOTTOM_BUS_HEIGHT;

  return {
    totalWidth,
    totalHeight,
    swimlanes,
    columnHeaders,
    positionedNodes,
    corridors: {
      topBusY,
      bottomBusY,
      interLaneBusY,
      columnLeftGutterX,
      columnRightGutterX
    }
  };
}
