"use client";

import { UserRole, type UserResponseDto } from "@ecosystem/contracts";
import { Lock, Search, Trash2, Unlock } from "lucide-react";
import { useMemo, useState } from "react";

interface AdminUsersTabProps {
  users: UserResponseDto[];
  currentUserId?: string;
  onUpdateRole: (userId: string, nextRole: UserRole) => Promise<void>;
  onUpdateStatus: (userId: string, nextActive: boolean) => Promise<void>;
  onDeleteUser: (user: UserResponseDto) => Promise<void>;
}

const ROLE_NUMBER_MAP: Record<string, UserRole> = {
  Audience: UserRole.Audience,
  Presenter: UserRole.Presenter,
  Host: UserRole.Host
};

export function AdminUsersTab({
  users,
  currentUserId,
  onUpdateRole,
  onUpdateStatus,
  onDeleteUser
}: AdminUsersTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.fullName ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, searchTerm, roleFilter]);

  async function runAction(userId: string, fn: () => Promise<void>) {
    setBusyUserId(userId);
    try {
      await fn();
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm username, email, họ tên..."
              className="h-10 w-64 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="all">Tất cả vai trò ({users.length})</option>
            <option value="Host">Host (Admin)</option>
            <option value="Presenter">Presenter</option>
            <option value="Audience">Audience</option>
          </select>
        </div>

        <span className="text-xs text-[var(--text-muted)]">
          Đang hiển thị <strong className="text-[var(--text-primary)]">{filteredUsers.length}</strong> / {users.length} tài khoản
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="min-w-full divide-y divide-[var(--border-hairline)] text-left text-xs">
          <thead className="bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">Tài khoản</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUserId;
              const isActive = u.isActive !== false;
              const isBusy = busyUserId === u.id;
              const currentRoleNum = ROLE_NUMBER_MAP[u.role] ?? UserRole.Audience;

              return (
                <tr key={u.id} data-testid={`admin-user-row-${u.username}`} className="hover:bg-[var(--bg-subtle)]/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                      <span>{u.username}</span>
                      {isSelf ? (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]">
                          Bạn
                        </span>
                      ) : null}
                    </div>
                    {u.fullName && u.fullName !== u.username ? (
                      <div className="text-[11px] text-[var(--text-muted)]">{u.fullName}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Vai trò của ${u.username}`}
                      disabled={isSelf || isBusy}
                      value={currentRoleNum}
                      onChange={(e) =>
                        void runAction(u.id, () => onUpdateRole(u.id, Number(e.target.value) as UserRole))
                      }
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-60"
                    >
                      <option value={UserRole.Audience}>Audience</option>
                      <option value={UserRole.Presenter}>Presenter</option>
                      <option value={UserRole.Host}>Host</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isActive
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
                      }`}
                    >
                      {isActive ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isSelf || isBusy}
                        data-testid={`toggle-status-${u.username}`}
                        onClick={() => void runAction(u.id, () => onUpdateStatus(u.id, !isActive))}
                        title={isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-45"
                      >
                        {isActive ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        <span>{isActive ? "Khóa" : "Mở khóa"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSelf || isBusy}
                        onClick={() => void runAction(u.id, () => onDeleteUser(u))}
                        title="Xóa mềm tài khoản"
                        className="inline-flex items-center justify-center rounded-lg border border-[var(--border-hairline)] p-1.5 text-rose-600 hover:border-rose-400 hover:bg-rose-50 disabled:opacity-45 dark:text-rose-400 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
