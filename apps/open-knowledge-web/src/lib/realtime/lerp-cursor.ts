export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function lerp(current: number, target: number, alpha = 0.22): number {
  return current + (target - current) * alpha;
}

export interface CursorAnchorMetrics {
  blockId: string | null;
  relativeX: number;
  relativeY: number;
  x: number;
  y: number;
}

/**
 * Chuẩn hóa tọa độ chuột (clientX, clientY) sang tỷ lệ tương đối [0, 1] của khối `[data-block-id]`
 * để đồng bộ đa độ phân giải (4K -> Laptop -> Tablet).
 */
export function resolveCursorAnchor(
  clientX: number,
  clientY: number,
  stageEl: HTMLElement
): CursorAnchorMetrics {
  const stageRect = stageEl.getBoundingClientRect();
  const x = Math.max(0, clientX - stageRect.left);
  const y = Math.max(0, clientY - stageRect.top);

  let targetEl: Element | null = document.elementFromPoint(clientX, clientY);
  let blockEl: HTMLElement | null = null;
  while (targetEl && targetEl !== stageEl) {
    if (targetEl instanceof HTMLElement && targetEl.dataset.blockId) {
      blockEl = targetEl;
      break;
    }
    targetEl = targetEl.parentElement;
  }

  if (blockEl) {
    const blockRect = blockEl.getBoundingClientRect();
    const width = Math.max(1, blockRect.width);
    const height = Math.max(1, blockRect.height);
    return {
      blockId: blockEl.dataset.blockId ?? null,
      relativeX: clamp01((clientX - blockRect.left) / width),
      relativeY: clamp01((clientY - blockRect.top) / height),
      x,
      y
    };
  }

  return {
    blockId: null,
    relativeX: clamp01(x / Math.max(1, stageRect.width)),
    relativeY: clamp01(y / Math.max(1, stageRect.height)),
    x,
    y
  };
}

/**
 * Quy đổi ngược `[data-block-id]` + `(relativeX, relativeY)` về tọa độ pixel trên khung hiện tại.
 */
export function resolveScreenPosition(
  stageEl: HTMLElement,
  blockId: string | null | undefined,
  relativeX: number,
  relativeY: number,
  fallbackX: number,
  fallbackY: number
): { x: number; y: number } {
  const stageRect = stageEl.getBoundingClientRect();

  if (blockId) {
    const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(blockId) : blockId;
    const blockEl = stageEl.querySelector<HTMLElement>(`[data-block-id="${escaped}"]`);
    if (blockEl) {
      const blockRect = blockEl.getBoundingClientRect();
      return {
        x: blockRect.left - stageRect.left + clamp01(relativeX) * blockRect.width,
        y: blockRect.top - stageRect.top + clamp01(relativeY) * blockRect.height
      };
    }
  }

  if (relativeX > 0 || relativeY > 0) {
    return {
      x: clamp01(relativeX) * stageRect.width,
      y: clamp01(relativeY) * stageRect.height
    };
  }

  return { x: fallbackX, y: fallbackY };
}
