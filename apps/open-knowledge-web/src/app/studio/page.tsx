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
  [ArticleStatus.Draft]: { label: "Draft", cls: "bg-amber-100 text-amber-800" },
  [ArticleStatus.Published]: { label: "Published", cls: "bg-emerald-100 text-emerald-800" },
  [ArticleStatus.Archived]: { label: "Archived", cls: "bg-slate-200 text-slate-700" }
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
    if (!window.confirm(`Xóa mềm bài viết "${article.title}"?`)) {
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
      title="Quản Lý Bài Viết CMS"
      subtitle="Soạn thảo, cập nhật Optimistic Concurrency, xuất gói ZIP hoặc xóa mềm tài liệu tri thức."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tiêu đề..."
              className="rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-indigo-500"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value={String(ArticleStatus.Published)}>Published</option>
            <option value={String(ArticleStatus.Draft)}>Draft</option>
            <option value={String(ArticleStatus.Archived)}>Archived</option>
          </select>
        </div>

        <Link
          href="/studio/articles/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          <FilePlus2 className="h-4 w-4" />
          Viết bài mới
        </Link>
      </div>

      {errorMessage ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {errorMessage}
        </div>
      ) : null}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : articles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Không có bài viết nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Tiêu đề &amp; Slug</th>
                <th className="px-4 py-3">Chuyên mục</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Lượt xem</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {articles.map((article) => {
                const badge = STATUS_BADGE[article.status] ?? {
                  label: article.statusName,
                  cls: "bg-slate-100 text-slate-700"
                };
                return (
                  <tr key={article.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{article.title}</div>
                      <div className="font-mono text-[11px] text-slate-400">{article.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{article.categoryTitle}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{article.viewCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/studio/articles/${article.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Sửa
                        </Link>
                        <Link
                          href={`/articles/${article.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Đọc
                        </Link>
                        <a
                          href={webApiClient.articles.getExportZipUrl(article.id)}
                          download
                          title="Tải gói ZIP"
                          className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDelete(article)}
                          title="Xóa mềm"
                          className="inline-flex items-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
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
