"use client";

import type {
  ArticleResponseDto,
  ClassroomSessionResponseDto,
  DatabaseStatusReportDto,
  TopicOverviewDto,
  UserResponseDto
} from "@ecosystem/contracts";
import { ArticleStatus, SessionStatus } from "@ecosystem/contracts";
import {
  Database,
  Eye,
  FilePlus2,
  FileText,
  FolderTree,
  Heart,
  Radio,
  Users
} from "lucide-react";
import Link from "next/link";

interface AdminOverviewTabProps {
  users: UserResponseDto[];
  articles: ArticleResponseDto[];
  sessions: ClassroomSessionResponseDto[];
  topics: TopicOverviewDto[];
  dbStatus: DatabaseStatusReportDto | null;
  onSwitchTab: (tab: "users" | "articles" | "classrooms" | "system") => void;
}

export function AdminOverviewTab({
  users,
  articles,
  sessions,
  topics,
  dbStatus,
  onSwitchTab
}: AdminOverviewTabProps) {
  const totalViews = articles.reduce((acc, item) => acc + (item.viewCount ?? 0), 0);
  const totalLikes = articles.reduce((acc, item) => acc + (item.likeCount ?? 0), 0);
  const publishedCount = articles.filter((a) => a.status === ArticleStatus.Published).length;
  const activeSessionsCount = sessions.filter((s) => s.status === SessionStatus.Active).length;
  const hostCount = users.filter((u) => u.role === "Host").length;
  const presenterCount = users.filter((u) => u.role === "Presenter").length;
  const categoryCount = topics.reduce(
    (sum, t) => sum + t.aspects.reduce((aSum, a) => aSum + a.categories.length, 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onSwitchTab("users")}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-left transition-colors hover:border-[var(--accent-primary)]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>Tài khoản hệ thống</span>
            <Users className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-3 font-serif text-3xl font-bold text-[var(--text-primary)]">
            {users.length}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {hostCount} Host · {presenterCount} Presenter · {users.length - hostCount - presenterCount} Audience
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab("articles")}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-left transition-colors hover:border-[var(--accent-primary)]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>Kho bài viết</span>
            <FileText className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-3 font-serif text-3xl font-bold text-[var(--text-primary)]">
            {articles.length}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span>{publishedCount} công khai</span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {totalViews}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-500">
              <Heart className="h-3.5 w-3.5 fill-current" />
              {totalLikes}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab("classrooms")}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-left transition-colors hover:border-[var(--accent-primary)]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>Phòng học Realtime</span>
            <Radio className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-3 font-serif text-3xl font-bold text-[var(--text-primary)]">
            {sessions.length}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {activeSessionsCount} phòng đang mở · {sessions.length - activeSessionsCount} đã đóng
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab("system")}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-left transition-colors hover:border-[var(--accent-primary)]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <span>Cơ sở dữ liệu</span>
            <Database className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-3 font-serif text-3xl font-bold text-[var(--text-primary)]">
            {dbStatus?.canConnect ? "Sẵn sàng" : "Gián đoạn"}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {topics.length} Topics · {categoryCount} Categories · {dbStatus?.appliedMigrations.length ?? 0} Migrations
          </p>
        </button>
      </div>

      {/* Quick Operations */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h2 className="font-serif text-lg font-bold text-[var(--text-primary)]">
          Tác vụ điều phối nhanh
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Truy cập nhanh các khu vực biên tập, phân loại tri thức và điều hành phòng học.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link
            href="/studio/articles/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <FilePlus2 className="h-4 w-4" />
            Soạn bài viết mới
          </Link>
          <Link
            href="/studio/taxonomy"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]"
          >
            <FolderTree className="h-4 w-4 text-[var(--accent-primary)]" />
            Quản lý Cây Tri Thức
          </Link>
          <Link
            href="/classroom"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]"
          >
            <Radio className="h-4 w-4 text-[var(--accent-primary)]" />
            Mở Phòng học mới
          </Link>
        </div>
      </div>
    </div>
  );
}
