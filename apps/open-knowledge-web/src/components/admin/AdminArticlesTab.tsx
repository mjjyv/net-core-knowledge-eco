"use client";

import { ArticleStatus, type ArticleResponseDto } from "@ecosystem/contracts";
import { Download, Edit3, ExternalLink, Eye, Heart, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { webApiClient } from "@/lib/client-api";

interface AdminArticlesTabProps {
  articles: ArticleResponseDto[];
  onDeleteArticle: (article: ArticleResponseDto, hardDelete: boolean) => Promise<void>;
}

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

export function AdminArticlesTab({ articles, onDeleteArticle }: AdminArticlesTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filteredArticles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return articles.filter((a) => {
      if (statusFilter !== "all" && String(a.status) !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        a.title.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q) ||
        a.categoryTitle.toLowerCase().includes(q)
      );
    });
  }, [articles, searchTerm, statusFilter]);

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
              placeholder="Tìm tiêu đề, tác giả, chuyên mục..."
              className="h-10 w-64 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="all">Tất cả trạng thái ({articles.length})</option>
            <option value={String(ArticleStatus.Published)}>Công khai</option>
            <option value={String(ArticleStatus.Draft)}>Bản nháp</option>
            <option value={String(ArticleStatus.Archived)}>Lưu trữ</option>
          </select>
        </div>

        <Link
          href="/studio/articles/new"
          className="inline-flex min-h-9 items-center rounded-lg bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
        >
          + Viết bài mới
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="min-w-full divide-y divide-[var(--border-hairline)] text-left text-xs">
          <thead className="bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">Tiêu đề</th>
              <th className="px-4 py-3">Tác giả</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Tương tác</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filteredArticles.map((article) => {
              const badge = STATUS_BADGE[article.status] ?? {
                label: "Bản nháp",
                cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
              };
              return (
                <tr key={article.id} className="hover:bg-[var(--bg-subtle)]/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[var(--text-primary)]">{article.title}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {article.categoryTitle} · /{article.slug}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{article.authorName}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" />
                      {article.viewCount}
                    </span>
                    <span className="ml-3 inline-flex items-center gap-1 text-rose-500">
                      <Heart className="h-3.5 w-3.5 fill-current" />
                      {article.likeCount ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/articles/${article.slug}`}
                        className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                        title="Xem bài viết"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/studio/articles/${article.id}/edit`}
                        className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                        title="Sửa bài viết"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Link>
                      <a
                        href={webApiClient.articles.getExportZipUrl(article.id)}
                        className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                        title="Tải ZIP"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void onDeleteArticle(article, false)}
                        className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-amber-600 hover:border-amber-400 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/60"
                        title="Xóa mềm (Soft Delete)"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteArticle(article, true)}
                        className="rounded-lg border border-rose-300/70 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                        title="Xóa vĩnh viễn"
                      >
                        Xóa hẳn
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
