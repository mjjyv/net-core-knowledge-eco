"use client";

import { SessionStatus, type ClassroomSessionResponseDto } from "@ecosystem/contracts";
import { ExternalLink, PowerOff, Sparkles, Users } from "lucide-react";
import Link from "next/link";

interface AdminClassroomsTabProps {
  sessions: ClassroomSessionResponseDto[];
  onEndSession: (roomCode: string) => Promise<void>;
}

const SESSION_BADGE: Record<number, { label: string; cls: string }> = {
  [SessionStatus.Scheduled]: {
    label: "Đã lên lịch",
    cls: "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300"
  },
  [SessionStatus.Active]: {
    label: "Đang diễn ra",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
  },
  [SessionStatus.Completed]: {
    label: "Đã kết thúc",
    cls: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
  },
  [SessionStatus.Cancelled]: {
    label: "Đã hủy",
    cls: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
  }
};

export function AdminClassroomsTab({ sessions, onEndSession }: AdminClassroomsTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <p className="text-xs text-[var(--text-secondary)]">
          Theo dõi toàn bộ phòng học trực tuyến (đang mở &amp; đã kết thúc) và đóng phòng từ xa khi cần.
        </p>
        <Link
          href="/classroom"
          className="inline-flex min-h-9 items-center rounded-lg bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
        >
          + Tạo phòng học
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="min-w-full divide-y divide-[var(--border-hairline)] text-left text-xs">
          <thead className="bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">Phòng học</th>
              <th className="px-4 py-3">Chủ phòng</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Spotlight / Thành viên</th>
              <th className="px-4 py-3 text-right">Điều khiển</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {sessions.map((session) => {
              const badge = SESSION_BADGE[session.status] ?? {
                label: "Đã kết thúc",
                cls: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              };
              const isActive = session.status === SessionStatus.Active;
              return (
                <tr key={session.id} className="hover:bg-[var(--bg-subtle)]/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[var(--text-primary)]">{session.title}</div>
                    <div className="font-mono text-[11px] text-[var(--accent-primary)]">{session.roomCode}</div>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{session.hostName}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Users className="h-3.5 w-3.5" />
                        {session.participantCount}
                      </span>
                      {session.isSpotlightActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Sparkles className="h-3 w-3" />
                          Spotlight
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/classroom/${session.roomCode}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Vào phòng
                      </Link>
                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => void onEndSession(session.roomCode)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300/70 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                        >
                          <PowerOff className="h-3.5 w-3.5" />
                          Đóng phòng
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
