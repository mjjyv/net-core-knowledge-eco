"use client";

import {
  ArticleStatus,
  EcosystemApiError,
  type ArticleResponseDto
} from "@ecosystem/contracts";
import { Download, Edit3, ExternalLink, FilePlus2, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { StudioShell } from "@/components/studio/StudioShell";
import { webApiClient } from "@/lib/client-api";

const STATUS_BADGE: Record<number, { label: string; cls: string }> = {
  [ArticleStatus.Draft]: {
    label: "Bản nháp",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
  },
  [ArticleStatus.Published]: {
    label: "Công khai",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
  },
  [ArticleStatus.Archived]: {
    label: "Lưu trữ",
    cls: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
  }
};

export default function StudioDashboardPage() {
  const { isAuthenticated, hasRole } = useAuth();
  const canAuthor = isAuthenticated && hasRole("Host", "Presenter");

  const [articles, setArticles] = useState<ArticleResponseDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadArticles = useCallback(async () => {
    if (!canAuthor) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const parsedStatus =
        statusFilter === "all" ? undefined : (Number(statusFilter) as ArticleStatus);
      const res = await webApiClient.articles.getPaged({
        pageNumber: 1,
        pageSize: 30,
        status: parsedStatus,
        searchTerm: searchTerm.trim() || undefined
      });
      setArticles(res.items);
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể tải danh sách bài viết."
      );
    } finally {
      setLoading(false);
    }
  }, [canAuthor, statusFilter, searchTerm]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  async function handleDelete(article: ArticleResponseDto) {
    if (!window.confirm(`Chuyển bài viết "${article.title}" vào thùng rác?`)) {
      return;
    }

    try {
      await webApiClient.articles.remove(article.id, false);
      setArticles((prev) => prev.filter((item) => item.id !== article.id));
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể xóa bài viết."
      );
    }
  }

  return (
    <StudioShell
      title="Quản Lý Bài Viết"
      subtitle="Biên tập nội dung, theo dõi trạng thái xuất bản, tải gói lưu trữ hoặc sắp xếp tài liệu tri thức."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tiêu đề..."
              className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium leading-normal text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value={String(ArticleStatus.Published)}>Công khai</option>
            <option value={String(ArticleStatus.Draft)}>Bản nháp</option>
            <option value={String(ArticleStatus.Archived)}>Lưu trữ</option>
          </select>
        </div>

        <Link
          href="/studio/articles/new"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <FilePlus2 className="h-4 w-4" />
          Viết bài mới
        </Link>
      </div>

      {errorMessage ? (
        <div className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          {errorMessage}
        </div>
      ) : null}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
      ) : articles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          Không có bài viết nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <table className="min-w-full divide-y divide-[var(--border-hairline)] text-left text-xs">
            <thead className="bg-[var(--bg-subtle)] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Tiêu đề &amp; Đường dẫn</th>
                <th className="px-4 py-3">Chuyên mục</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Lượt xem</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {articles.map((article) => {
                const badge = STATUS_BADGE[article.status] ?? {
                  label: article.statusName,
                  cls: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                };
                return (
                  <tr key={article.id} className="transition-colors hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--text-primary)]">{article.title}</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">{article.slug}</div>
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-secondary)]">{article.categoryTitle}</td>
                    <td className="px-4 py-3.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[var(--text-secondary)]">
                      {article.viewCount}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/studio/articles/${article.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Sửa
                        </Link>
                        <Link
                          href={`/articles/${article.slug}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-1.5 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Đọc
                        </Link>
                        <a
                          href={webApiClient.articles.getExportZipUrl(article.id)}
                          download
                          title="Tải gói ZIP"
                          className="inline-flex items-center rounded-md border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDelete(article)}
                          title="Xóa bài viết"
                          className="inline-flex items-center rounded-md border border-rose-300/70 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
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
      )}
    </StudioShell>
  );
}
