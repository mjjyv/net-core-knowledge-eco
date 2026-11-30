"use client";

import {
  EcosystemApiError,
  UserRole,
  type ArticleResponseDto,
  type ClassroomSessionResponseDto,
  type ConfigEnvironmentInfoDto,
  type ConfigOptionsReportDto,
  type DatabaseStatusReportDto,
  type TopicOverviewDto,
  type UserResponseDto
} from "@ecosystem/contracts";
import {
  Database,
  FileText,
  LayoutDashboard,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminArticlesTab } from "@/components/admin/AdminArticlesTab";
import { AdminClassroomsTab } from "@/components/admin/AdminClassroomsTab";
import { AdminOverviewTab } from "@/components/admin/AdminOverviewTab";
import { AdminSystemTab } from "@/components/admin/AdminSystemTab";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";

type AdminTabId = "overview" | "users" | "articles" | "classrooms" | "system";

const TAB_ITEMS: Array<{ id: AdminTabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { id: "users", label: "Người dùng", icon: Users },
  { id: "articles", label: "Bài viết", icon: FileText },
  { id: "classrooms", label: "Phòng học", icon: Radio },
  { id: "system", label: "Hệ thống & CSDL", icon: Database }
];

export default function AdminDashboardPage() {
  const { user, isAuthenticated, isLoading: authLoading, hasRole } = useAuth();
  const isHost = isAuthenticated && hasRole("Host");

  const [activeTab, setActiveTab] = useState<AdminTabId>("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [users, setUsers] = useState<UserResponseDto[]>([]);
  const [articles, setArticles] = useState<ArticleResponseDto[]>([]);
  const [sessions, setSessions] = useState<ClassroomSessionResponseDto[]>([]);
  const [topics, setTopics] = useState<TopicOverviewDto[]>([]);
  const [dbStatus, setDbStatus] = useState<DatabaseStatusReportDto | null>(null);
  const [envInfo, setEnvInfo] = useState<ConfigEnvironmentInfoDto | null>(null);
  const [optionsReport, setOptionsReport] = useState<ConfigOptionsReportDto | null>(null);

  const loadAll = useCallback(async (isManualRefresh = false) => {
    if (!isHost) {
      setLoading(false);
      return;
    }

    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    const results = await Promise.allSettled([
      webApiClient.users.getAll(),
      webApiClient.articles.getPaged({ pageNumber: 1, pageSize: 50 }),
      webApiClient.sessions.listActive(),
      webApiClient.taxonomy.getOverview(),
      webApiClient.admin.getDatabaseStatus(),
      webApiClient.admin.getEnvironmentInfo(),
      webApiClient.admin.getOptionsReport()
    ]);

    const errors: string[] = [];

    if (results[0].status === "fulfilled") setUsers(results[0].value);
    else errors.push("Người dùng");

    if (results[1].status === "fulfilled") setArticles(results[1].value.items);
    else errors.push("Bài viết");

    if (results[2].status === "fulfilled") setSessions(results[2].value);
    else errors.push("Phòng học");

    if (results[3].status === "fulfilled") setTopics(results[3].value);
    else errors.push("Cây Tri Thức");

    if (results[4].status === "fulfilled") setDbStatus(results[4].value);
    else errors.push("Chẩn đoán CSDL");

    if (results[5].status === "fulfilled") setEnvInfo(results[5].value);
    if (results[6].status === "fulfilled") setOptionsReport(results[6].value);

    if (errors.length > 0) {
      setErrorMessage(`Không thể tải một số dữ liệu: ${errors.join(", ")}.`);
    }

    setLoading(false);
    setRefreshing(false);
  }, [isHost]);

  useEffect(() => {
    if (!authLoading) {
      void loadAll(false);
    }
  }, [authLoading, loadAll]);

  async function handleUpdateUserRole(userId: string, nextRole: UserRole) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await webApiClient.users.updateRole(userId, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setStatusMessage(`Đã cập nhật vai trò cho ${updated.username} thành ${updated.role}.`);
    } catch (err) {
      setErrorMessage(err instanceof EcosystemApiError ? err.message : "Không thể cập nhật vai trò.");
    }
  }

  async function handleUpdateUserStatus(userId: string, nextActive: boolean) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await webApiClient.users.updateStatus(userId, nextActive);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setStatusMessage(
        nextActive
          ? `Đã mở khóa tài khoản ${updated.username}.`
          : `Đã khóa tài khoản ${updated.username}.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể cập nhật trạng thái tài khoản."
      );
    }
  }

  async function handleDeleteUser(target: UserResponseDto) {
    if (!window.confirm(`Xóa mềm tài khoản "${target.username}"?`)) {
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await webApiClient.users.remove(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setStatusMessage(`Đã xóa mềm tài khoản ${target.username}.`);
    } catch (err) {
      setErrorMessage(err instanceof EcosystemApiError ? err.message : "Không thể xóa tài khoản.");
    }
  }

  async function handleDeleteArticle(article: ArticleResponseDto, hardDelete: boolean) {
    const confirmText = hardDelete
      ? `Xóa VĨNH VIỄN bài viết "${article.title}"? Hành động này không thể hoàn tác.`
      : `Chuyển bài viết "${article.title}" vào thùng rác (Soft Delete)?`;
    if (!window.confirm(confirmText)) {
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await webApiClient.articles.remove(article.id, hardDelete);
      setArticles((prev) => prev.filter((a) => a.id !== article.id));
      setStatusMessage(`Đã xóa bài viết "${article.title}".`);
    } catch (err) {
      setErrorMessage(err instanceof EcosystemApiError ? err.message : "Không thể xóa bài viết.");
    }
  }

  async function handleEndSession(roomCode: string) {
    if (!window.confirm(`Kết thúc phòng học "${roomCode}" ngay lập tức?`)) {
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await webApiClient.sessions.end(roomCode);
      setSessions((prev) => prev.map((s) => (s.roomCode === roomCode ? updated : s)));
      setStatusMessage(`Đã đóng phòng học ${roomCode}.`);
    } catch (err) {
      setErrorMessage(err instanceof EcosystemApiError ? err.message : "Không thể đóng phòng học.");
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!isHost) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6" data-testid="admin-access-denied">
        <div className="rounded-2xl border border-amber-300/70 bg-[var(--bg-surface)] p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-4 font-serif text-2xl font-bold text-[var(--text-primary)]">
            Khu vực dành riêng cho Quản trị viên (Host)
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {isAuthenticated
              ? `Tài khoản "${user?.username}" (${user?.role}) không có quyền truy cập Trung Tâm Quản Trị.`
              : "Vui lòng đăng nhập bằng tài khoản có vai trò Host để tiếp tục."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
            >
              Đăng nhập tài khoản Host
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-10 items-center rounded-lg border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Về Trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[var(--bg-canvas)]">
      {/* Admin Header */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                <ShieldCheck className="h-4 w-4" />
                <span>Host Administration Console</span>
              </div>
              <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                Trung Tâm Quản Trị Hệ Thống
              </h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Quản lý tập trung người dùng, phân quyền, kho bài viết, phòng học Realtime và chẩn đoán cơ sở dữ liệu.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-[var(--accent-primary)] ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Đang làm mới..." : "Làm mới dữ liệu"}</span>
            </button>
          </div>

          {/* Admin Sub-Navigation Tabs */}
          <div className="mt-6 flex flex-wrap gap-2">
            {TAB_ITEMS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  data-testid={`admin-tab-${tab.id}`}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6 lg:px-8">
        {statusMessage ? (
          <div className="rounded-xl border border-emerald-300/70 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {statusMessage}
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            {errorMessage}
          </div>
        ) : null}

        {loading ? (
          <div className="h-80 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        ) : activeTab === "overview" ? (
          <AdminOverviewTab
            users={users}
            articles={articles}
            sessions={sessions}
            topics={topics}
            dbStatus={dbStatus}
            onSwitchTab={setActiveTab}
          />
        ) : activeTab === "users" ? (
          <AdminUsersTab
            users={users}
            currentUserId={user?.id}
            onUpdateRole={handleUpdateUserRole}
            onUpdateStatus={handleUpdateUserStatus}
            onDeleteUser={handleDeleteUser}
          />
        ) : activeTab === "articles" ? (
          <AdminArticlesTab articles={articles} onDeleteArticle={handleDeleteArticle} />
        ) : activeTab === "classrooms" ? (
          <AdminClassroomsTab sessions={sessions} onEndSession={handleEndSession} />
        ) : (
          <AdminSystemTab
            dbStatus={dbStatus}
            envInfo={envInfo}
            optionsReport={optionsReport}
            topics={topics}
          />
        )}
      </section>
    </div>
  );
}
