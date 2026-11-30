"use client";

import type { FloatingMessageDto, UserCursorDto } from "@ecosystem/contracts";
import { MessageSquare } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";
import { lerp, resolveScreenPosition } from "@/lib/realtime/lerp-cursor";

const CURSOR_COLORS = [
  "#4f46e5",
  "#059669",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0284c7"
];

function colorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length] ?? "#4f46e5";
}

export interface LiveCursorOverlayProps {
  stageRef: RefObject<HTMLDivElement | null>;
  cursors: UserCursorDto[];
  floatingMessages: FloatingMessageDto[];
}

/**
 * Lớp phủ con trỏ thời gian thực dùng LERP nội suy tuyến tính 60fps kết hợp GPU `translate3d`
 * và hiển thị bóng chat ngữ cảnh nổi tự hủy sau 8 giây (Phase 22).
 */
export function LiveCursorOverlay({
  stageRef,
  cursors,
  floatingMessages
}: LiveCursorOverlayProps) {
  const cursorElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const animatedPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const latestCursorsRef = useRef<UserCursorDto[]>(cursors);
  latestCursorsRef.current = cursors;

  useEffect(() => {
    let rafId = 0;

    function tick() {
      const stageEl = stageRef.current;
      if (stageEl) {
        for (const cursor of latestCursorsRef.current) {
          const target = resolveScreenPosition(
            stageEl,
            cursor.blockId,
            cursor.relativeX,
            cursor.relativeY,
            cursor.x,
            cursor.y
          );
          const prev = animatedPosRef.current.get(cursor.connectionId) ?? target;
          const next = {
            x: lerp(prev.x, target.x, 0.25),
            y: lerp(prev.y, target.y, 0.25)
          };
          animatedPosRef.current.set(cursor.connectionId, next);

          const el = cursorElsRef.current.get(cursor.connectionId);
          if (el) {
            el.style.transform = `translate3d(${next.x.toFixed(1)}px, ${next.y.toFixed(1)}px, 0)`;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [stageRef]);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Remote LERP Cursors */}
      {cursors.map((cursor) => {
        const color = colorForUser(cursor.userId || cursor.username);
        return (
          <div
            key={cursor.connectionId}
            ref={(el) => {
              if (el) {
                cursorElsRef.current.set(cursor.connectionId, el);
              } else {
                cursorElsRef.current.delete(cursor.connectionId);
              }
            }}
            style={{
              transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
              willChange: "transform"
            }}
            className="absolute top-0 left-0 flex items-start gap-1"
          >
            <svg width="16" height="20" viewBox="0 0 16 20" fill="none" className="drop-shadow-xs">
              <path
                d="M1 1L14 10.5L8 12L5 18.5L1 1Z"
                fill={color}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </svg>
            <span
              style={{ backgroundColor: color }}
              className="rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-white shadow-xs"
            >
              {cursor.username}
              {cursor.selectionStart !== null &&
              cursor.selectionStart !== undefined &&
              cursor.selectionEnd !== null &&
              cursor.selectionEnd !== undefined
                ? ` [${cursor.selectionStart}:${cursor.selectionEnd}]`
                : ""}
            </span>
          </div>
        );
      })}

      {/* 8-Second Floating Chat Bubbles */}
      {floatingMessages.length > 0 ? (
        <div className="absolute top-4 right-4 flex max-w-xs flex-col gap-2">
          {floatingMessages.map((msg) => (
            <div
              key={msg.messageId}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3.5 py-2 text-xs shadow-lg backdrop-blur-xs"
            >
              <div className="flex items-center gap-1.5 font-bold text-[var(--accent-primary)]">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{msg.username}</span>
                {msg.anchorBlockId ? (
                  <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-primary)]">
                    #{msg.anchorBlockId.slice(0, 12)}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[var(--text-primary)]">{msg.content}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
