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
}

export interface PositionedNode {
  node: ArchitectureNode;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SwimlaneLayoutResult {
  totalWidth: number;
  totalHeight: number;
  swimlanes: SwimlaneBox[];
  columnHeaders: ColumnHeaderBox[];
  positionedNodes: PositionedNode[];
}

export const LAYOUT_CONSTANTS = {
  LEFT_RAIL_WIDTH: 224,
  HEADER_HEIGHT: 76,
  COLUMN_WIDTH: 256,
  COLUMN_GAP: 18,
  CROSSCUTTING_EXTRA_GAP: 24,
  NODE_WIDTH: 224,
  NODE_HEIGHT: 84,
  NODE_STACK_GAP: 14,
  LANE_PADDING_Y: 22,
  LANE_GAP: 18
} as const;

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

  // Always compute full upstream/downstream counts for Inspector metadata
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
    // chain = both upstream & downstream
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

  // Compute X coordinates for each vertical aspect column
  const aspectXMap = new Map<VerticalAspectId, number>();
  let cursorX = LEFT_RAIL_WIDTH + COLUMN_GAP;
  const columnHeaders: ColumnHeaderBox[] = [];

  for (const aspect of sortedAspects) {
    if (aspect.isCrossCutting) {
      cursorX += CROSSCUTTING_EXTRA_GAP;
    }
    aspectXMap.set(aspect.id, cursorX);
    columnHeaders.push({
      aspectId: aspect.id,
      x: cursorX,
      y: 0,
      width: COLUMN_WIDTH,
      height: HEADER_HEIGHT
    });
    cursorX += COLUMN_WIDTH + COLUMN_GAP;
  }

  const totalWidth = cursorX + 12;

  // Determine how many stacked nodes exist per layer across all columns so each swimlane fits cleanly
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

  let cursorY = HEADER_HEIGHT + LANE_GAP;
  const swimlanes: SwimlaneBox[] = [];
  const positionedNodes: PositionedNode[] = [];

  for (const layer of sortedLayers) {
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

    for (const aspect of sortedAspects) {
      const nodesInCell = cellNodes.get(`${layer.id}:${aspect.id}`) ?? [];
      if (nodesInCell.length === 0) {
        continue;
      }

      const colX = aspectXMap.get(aspect.id)!;
      const nodeX = colX + Math.floor((COLUMN_WIDTH - NODE_WIDTH) / 2);
      const totalStackHeight =
        nodesInCell.length * NODE_HEIGHT + Math.max(0, nodesInCell.length - 1) * NODE_STACK_GAP;
      const startY = cursorY + Math.floor((laneHeight - totalStackHeight) / 2);

      nodesInCell.forEach((node, idx) => {
        positionedNodes.push({
          node,
          x: nodeX,
          y: startY + idx * (NODE_HEIGHT + NODE_STACK_GAP),
          width: NODE_WIDTH,
          height: NODE_HEIGHT
        });
      });
    }

    cursorY += laneHeight + LANE_GAP;
  }

  return {
    totalWidth,
    totalHeight: cursorY + 12,
    swimlanes,
    columnHeaders,
    positionedNodes
  };
}
