export type ArchitectureLayerId = "webapi" | "application" | "domain" | "infrastructure";

export type VerticalAspectId =
  | "identity"
  | "taxonomy"
  | "content"
  | "ingestion"
  | "files"
  | "realtime"
  | "ops"
  | "crosscutting";

export type NodeKind =
  | "controller"
  | "hub"
  | "worker"
  | "middleware"
  | "service"
  | "entity"
  | "contract"
  | "repository"
  | "adapter";

export type EdgeDirection = "runtime" | "static";

export type EdgeRelation =
  | "invokes"
  | "delegates"
  | "persists"
  | "enqueues"
  | "broadcasts"
  | "intercepts"
  | "implements"
  | "depends_on"
  | "guards";

export type FlowCategory = "use_case" | "sequence";

export type ActorRole = "Guest" | "Audience" | "Presenter" | "Host" | "System";

export type FocusScopeMode = "neighbors" | "upstream" | "downstream" | "chain";

export interface LayerMeta {
  id: ArchitectureLayerId;
  order: number;
  title: string;
  projectName: string;
  shortRole: string;
  dependencyNote: string;
  accentHex: string;
}

export interface AspectMeta {
  id: VerticalAspectId;
  order: number;
  shortCode: string;
  title: string;
  subtitle: string;
  protocol: string;
  isCrossCutting?: boolean;
  accentHex: string;
  badgeClass: string;
}

export interface ArchitectureNode {
  id: string;
  label: string;
  subtitle: string;
  layer: ArchitectureLayerId;
  aspect: VerticalAspectId;
  kind: NodeKind;
  slotIndex?: number;
  sourcePath: string;
  summary: string;
  responsibilities: string[];
  highlights: string[];
}

export interface ArchitectureEdge {
  id: string;
  source: string;
  target: string;
  relation: EdgeRelation;
  direction: EdgeDirection;
  label?: string;
  crossCutting?: boolean;
}

export interface FlowStep {
  order: number;
  edgeId: string;
  action: string;
  /** Giải thích bằng ngôn ngữ dễ hiểu cho người mới: bước này gọi để làm gì và vì sao cần tách như vậy. */
  beginnerNote: string;
  /** Tệp mã nguồn thực thi chính ở bước này (nếu không điền sẽ suy ra từ nút nguồn/đích). */
  filePath?: string;
  /** Tên phương thức / hàm / middleware cụ thể chạy ở bước này. */
  method?: string;
  payload?: string;
}

export interface ArchitectureFlow {
  id: string;
  code: string;
  category: FlowCategory;
  aspect: VerticalAspectId;
  actor: ActorRole;
  name: string;
  summary: string;
  steps: FlowStep[];
}

export interface ArchitectureDataset {
  version: string;
  title: string;
  layers: LayerMeta[];
  aspects: AspectMeta[];
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  flows: ArchitectureFlow[];
}
