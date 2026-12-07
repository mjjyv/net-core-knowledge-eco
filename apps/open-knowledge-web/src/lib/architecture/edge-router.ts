import type { CorridorGeometry, PositionedNode } from "./graph-engine";
import type { ArchitectureEdge } from "./schema";

export type CorridorRouteKind =
  | "direct"
  | "horizontal-bus"
  | "vertical-gutter"
  | "bottom-bypass";

export interface ComputedEdgeRoute {
  sourceHandle: string;
  targetHandle: string;
  routeKind: CorridorRouteKind;
  corridorCoord?: number;
  /** Tỷ lệ vị trí đặt nhãn/badge trên đoạn hành lang (0.28..0.72) để nhiều cạnh không bao giờ đè số lên nhau */
  labelRatio: number;
}

/**
 * Bộ định tuyến phân làn thông minh trên toàn đồ thị:
 * - Nhánh đi xuống tầng liền kề (VD: Service -> Entity, bước 5): luôn xuất phát từ ĐÁY Service xuống ĐỈNH Entity
 *   (tự động luồn qua khe gần nếu có thẻ anh em nằm giữa, không đụng rãnh trái/phải).
 * - Khi một nguồn có nhiều nhánh bỏ tầng trong cùng cột (VD: Service -> Adapter bước 4, Service -> Repo bước 6):
 *   tự động tách sang 2 bên đối xứng — Adapter / nhánh 1 đi RÃNH TRÁI, Repository / nhánh 2 đi RÃNH PHẢI!
 * - Cạnh vượt >= 2 cột: đi theo hành lang ngang trống (Top Bus / Inter-Lane Bus / Bottom Bus).
 * - Các cạnh dùng chung 1 rãnh hoặc 1 hành lang ngang sẽ được cấp làn tách biệt (16px) + so le vị trí badge!
 */
export function computeAllEdgeRoutes(
  visibleEdges: ArchitectureEdge[],
  positionedMap: Map<string, PositionedNode>,
  allPositioned: PositionedNode[],
  corridors: CorridorGeometry
): Map<string, ComputedEdgeRoute> {
  const routes = new Map<string, ComputedEdgeRoute>();

  // 1. Gom nhóm các cạnh cùng cột bỏ qua tầng (>= 2 tầng hoặc nhảy qua ô anh em) theo từng nguồn để phân làn Trái / Phải thông minh
  const skipLayerBySource = new Map<string, ArchitectureEdge[]>();
  for (const edge of visibleEdges) {
    const sPos = positionedMap.get(edge.source);
    const tPos = positionedMap.get(edge.target);
    if (!sPos || !tPos) {
      continue;
    }
    if (sPos.columnIndex === tPos.columnIndex && tPos.layerOrder - sPos.layerOrder >= 2) {
      const list = skipLayerBySource.get(edge.source) ?? [];
      list.push(edge);
      skipLayerBySource.set(edge.source, list);
    }
  }

  // Gán bên Trái / Phải cố định cho các nhánh skip-layer xuất phát từ cùng một nguồn (VD: AuthService -> BCrypt Trái, AuthService -> UserRepo Phải)
  const skipLayerSideMap = new Map<string, "left" | "right">();
  for (const [, edges] of skipLayerBySource) {
    // Sắp xếp theo target.y tăng dần: Adapter (slot 0, ở trên) nhận Trái, Repository (slot 1, ở dưới) nhận Phải
    const sorted = [...edges].sort((a, b) => {
      const ta = positionedMap.get(a.target)!;
      const tb = positionedMap.get(b.target)!;
      if (ta.y !== tb.y) {
        return ta.y - tb.y;
      }
      return a.id.localeCompare(b.id);
    });

    if (sorted.length === 1) {
      const only = sorted[0]!;
      const targetKind = positionedMap.get(only.target)?.node.kind;
      // Repository mặc định đi RÃNH PHẢI để nhường rãnh trái cho Controller/Adapter; Adapter đi RÃNH TRÁI
      skipLayerSideMap.set(only.id, targetKind === "repository" ? "right" : "left");
    } else {
      sorted.forEach((edge, idx) => {
        skipLayerSideMap.set(edge.id, idx % 2 === 0 ? "left" : "right");
      });
    }
  }

  // Theo dõi các cạnh đi chung một hành lang để cấp làn song song tách biệt hoàn toàn
  interface CorridorUsage {
    edgeId: string;
    spanStart: number;
    spanEnd: number;
    baseCoord: number;
    expandDirection: 1 | -1;
  }

  const gutterBuckets = new Map<string, CorridorUsage[]>();
  const busBuckets = new Map<string, CorridorUsage[]>();

  for (const edge of visibleEdges) {
    const sPos = positionedMap.get(edge.source);
    const tPos = positionedMap.get(edge.target);
    if (!sPos || !tPos) {
      continue;
    }

    const colDiff = Math.abs(sPos.columnIndex - tPos.columnIndex);
    const sameColumn = colDiff === 0;
    const sCy = sPos.y + sPos.height / 2;
    const tCy = tPos.y + tPos.height / 2;
    const sCx = sPos.x + sPos.width / 2;
    const tCx = tPos.x + tPos.width / 2;

    // CASE 1: Cạnh vượt >= 2 cột → Hành lang ngang trống (Horizontal Bus)
    if (colDiff >= 2) {
      const minLayer = Math.min(sPos.layerOrder, tPos.layerOrder);
      const maxLayer = Math.max(sPos.layerOrder, tPos.layerOrder);

      let bucketKey = "bus:app-dom";
      let baseBusY = corridors.interLaneBusY["application-domain"] ?? corridors.topBusY;
      let sourceHandle = baseBusY < sCy ? "s-top" : "s-bottom";
      let targetHandle = baseBusY < tCy ? "t-top" : "t-bottom";

      if (minLayer === 0 && maxLayer === 0) {
        bucketKey = "bus:top";
        baseBusY = corridors.topBusY;
        sourceHandle = "s-top";
        targetHandle = "t-top";
      } else if (minLayer === 3 && maxLayer === 3) {
        bucketKey = "bus:bottom";
        baseBusY = corridors.bottomBusY;
        sourceHandle = "s-bottom";
        targetHandle = "t-bottom";
      } else if (minLayer === 0 && maxLayer <= 1) {
        bucketKey = "bus:web-app";
        baseBusY = corridors.interLaneBusY["webapi-application"] ?? corridors.topBusY;
        sourceHandle = baseBusY < sCy ? "s-top" : "s-bottom";
        targetHandle = baseBusY < tCy ? "t-top" : "t-bottom";
      } else if (minLayer >= 2) {
        bucketKey = "bus:dom-inf";
        baseBusY = corridors.interLaneBusY["domain-infrastructure"] ?? corridors.bottomBusY;
        sourceHandle = baseBusY < sCy ? "s-top" : "s-bottom";
        targetHandle = baseBusY < tCy ? "t-top" : "t-bottom";
      }

      routes.set(edge.id, {
        sourceHandle,
        targetHandle,
        routeKind: "horizontal-bus",
        corridorCoord: baseBusY,
        labelRatio: 0.5
      });

      const list = busBuckets.get(bucketKey) ?? [];
      list.push({
        edgeId: edge.id,
        spanStart: Math.min(sCx, tCx),
        spanEnd: Math.max(sCx, tCx),
        baseCoord: baseBusY,
        expandDirection: bucketKey === "bus:top" ? -1 : 1
      });
      busBuckets.set(bucketKey, list);
      continue;
    }

    // CASE 2: Cạnh cùng cột
    if (sameColumn) {
      const minY = Math.min(sCy, tCy);
      const maxY = Math.max(sCy, tCy);
      const layerDiff = tPos.layerOrder - sPos.layerOrder;

      // Tìm các thẻ nằm chắn giữa source và target trong cùng cột
      const obstacles = allPositioned.filter(
        (p) =>
          p.node.id !== sPos.node.id &&
          p.node.id !== tPos.node.id &&
          p.columnIndex === sPos.columnIndex &&
          p.y + p.height / 2 > minY + 10 &&
          p.y + p.height / 2 < maxY - 10
      );

      // 2A. Nhánh đi xuống TẦNG LIỀN KỀ (VD: Service -> Entity bước 5, hoặc Controller -> Service):
      // Nếu là Service -> Entity (tầng Application -> Domain): LUÔN nối từ ĐÁY Service xuống ĐỈNH Entity!
      if (layerDiff === 1 && sPos.node.layer === "application" && tPos.node.layer === "domain") {
        if (obstacles.length === 0) {
          routes.set(edge.id, {
            sourceHandle: "s-bottom",
            targetHandle: "t-top",
            routeKind: "direct",
            labelRatio: 0.5
          });
        } else {
          // Có thẻ anh em (VD: UserService hoặc ArticleZipExportService) nằm ngay dưới Service ->
          // Vẫn xuất phát từ ĐÁY Service, vòng nhẹ qua khe bên cạnh thẻ anh em (khác hẳn rãnh ngoài Trái/Phải), rồi vào ĐỈNH Entity!
          const sibling = obstacles[0]!;
          const bypassX = sibling.x - 16; // khe gọn ngay sát cạnh trái thẻ anh em, hoàn toàn tách biệt rãnh ngoài
          routes.set(edge.id, {
            sourceHandle: "s-bottom",
            targetHandle: "t-top",
            routeKind: "bottom-bypass",
            corridorCoord: bypassX,
            labelRatio: 0.45
          });
        }
        continue;
      }

      // 2B. Nhánh bỏ qua tầng (>= 2 tầng, VD: AuthService -> BCrypt Trái, AuthService -> UserRepo Phải)
      // HOẶC nhánh cùng tầng/liền kề có thẻ chắn giữa (VD: AuthController -> AuthService chắn bởi UsersController)
      if (obstacles.length > 0 || layerDiff >= 2) {
        const assignedSide =
          skipLayerSideMap.get(edge.id) ??
          (tPos.node.kind === "repository" && sPos.node.layer === "application" ? "right" : "left");

        const useLeft = assignedSide === "left";
        const baseGutter = useLeft
          ? corridors.columnLeftGutterX[sPos.node.aspect]
          : corridors.columnRightGutterX[sPos.node.aspect];

        routes.set(edge.id, {
          sourceHandle: useLeft ? "s-left" : "s-right",
          targetHandle: useLeft ? "t-left" : "t-right",
          routeKind: "vertical-gutter",
          corridorCoord: baseGutter,
          labelRatio: 0.5
        });

        const bucketKey = `gutter:${sPos.node.aspect}:${assignedSide}`;
        const list = gutterBuckets.get(bucketKey) ?? [];
        list.push({
          edgeId: edge.id,
          spanStart: minY,
          spanEnd: maxY,
          baseCoord: baseGutter,
          expandDirection: useLeft ? -1 : 1
        });
        gutterBuckets.set(bucketKey, list);
        continue;
      }

      // 2C. Cùng cột, không có thẻ chắn (đi thẳng Đáy -> Đỉnh hoặc Đỉnh -> Đáy)
      routes.set(edge.id, {
        sourceHandle: tCy >= sCy ? "s-bottom" : "s-top",
        targetHandle: tCy >= sCy ? "t-top" : "t-bottom",
        routeKind: "direct",
        labelRatio: 0.5
      });
      continue;
    }

    // CASE 3: Hai cột liền kề (colDiff === 1)
    if (Math.abs(tCy - sCy) > 120) {
      routes.set(edge.id, {
        sourceHandle: tCy >= sCy ? "s-bottom" : "s-top",
        targetHandle: tCy >= sCy ? "t-top" : "t-bottom",
        routeKind: "direct",
        labelRatio: 0.5
      });
    } else {
      routes.set(edge.id, {
        sourceHandle: tCx >= sCx ? "s-right" : "s-left",
        targetHandle: tCx >= sCx ? "t-left" : "t-right",
        routeKind: "direct",
        labelRatio: 0.5
      });
    }
  }

  // 2. Phân làn song song (Track Separation) cho các cạnh chia sẻ cùng một rãnh dọc hoặc hành lang ngang
  const assignParallelTracks = (
    buckets: Map<string, CorridorUsage[]>,
    trackSpacingPx: number
  ) => {
    const labelRatioCycle = [0.46, 0.34, 0.62, 0.28, 0.72];

    for (const [, usages] of buckets) {
      if (usages.length <= 1) {
        continue;
      }

      // Sắp xếp theo điểm bắt đầu để gán làn greedy (Interval Graph Coloring)
      const sorted = [...usages].sort((a, b) => a.spanStart - b.spanStart);
      const trackEnds: number[] = [];

      sorted.forEach((usage, idx) => {
        let trackIdx = trackEnds.findIndex((end) => end + 20 < usage.spanStart);
        if (trackIdx === -1) {
          trackIdx = trackEnds.length;
          trackEnds.push(usage.spanEnd);
        } else {
          trackEnds[trackIdx] = usage.spanEnd;
        }

        const existing = routes.get(usage.edgeId);
        if (existing && typeof existing.corridorCoord === "number") {
          // Làn 0 ở đúng trục chính, làn 1 lệch ra ngoài 16px, làn 2 lệch 32px...
          const shift = trackIdx * trackSpacingPx * usage.expandDirection;
          routes.set(usage.edgeId, {
            ...existing,
            corridorCoord: usage.baseCoord + shift,
            labelRatio: labelRatioCycle[idx % labelRatioCycle.length] ?? 0.5
          });
        }
      });
    }
  };

  assignParallelTracks(gutterBuckets, 16);
  assignParallelTracks(busBuckets, 12);

  return routes;
}
