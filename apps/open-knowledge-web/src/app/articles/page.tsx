import { ArticleStatus, type ArticleResponseDto, type TopicOverviewDto } from "@ecosystem/contracts";
import { ArrowLeft, ArrowRight, Clock, Eye, FileText, Search, Tag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thư Viện Bài Viết Tri Thức",
  description:
    "Tra cứu toàn bộ bài viết kỹ thuật chuẩn Markdown AST, công thức KaTeX, sơ đồ Mermaid và mã nguồn tương tác."
};

interface ArticlesPageProps {
  searchParams: Promise<{
    q?: string;
    categoryId?: string;
    topicId?: string;
    page?: string;
    pageSize?: string;
  }>;
}

function buildArticlesHref(params: {
  q?: string;
  categoryId?: string;
  topicId?: string;
  page?: number;
  pageSize?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.categoryId) sp.set("categoryId", params.categoryId);
  if (params.topicId) sp.set("topicId", params.topicId);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  if (params.pageSize && params.pageSize !== 10) sp.set("pageSize", String(params.pageSize));
  const qs = sp.toString();
  return qs ? `/articles?${qs}` : "/articles";
}

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const sp = await searchParams;
  const searchTerm = sp.q?.trim() || undefined;
  const categoryId = sp.categoryId?.trim() || undefined;
  const topicId = sp.topicId?.trim() || undefined;
  const requestedPage = Math.min(2147483647, Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1));
  const size = Number(sp.pageSize);
  const pageSize = [10, 20, 50].includes(size) ? size : 10;
  let pageNumber = requestedPage;

  const api = createServerApiClient();
  let items: ArticleResponseDto[] = [];
  let totalCount = 0;
  let totalPages = 1;
  let hasPreviousPage = false;
  let hasNextPage = false;
  let topics: TopicOverviewDto[] = [];
  let loadError: string | null = null;

  const [articlesRes, taxonomyRes] = await Promise.allSettled([
    api.articles.getPagedWithMeta(
      {
        searchTerm,
        categoryId,
        topicId,
        pageNumber: requestedPage,
        pageSize,
        status: ArticleStatus.Published
      },
      { cache: "no-store" }
    ),
    api.taxonomy.getOverview({ cache: "no-store" })
  ]);

  if (articlesRes.status === "fulfilled") {
    items = articlesRes.value.data.items;
    totalCount = articlesRes.value.data.totalCount;
    pageNumber = articlesRes.value.data.pageNumber;
    totalPages = Math.max(1, articlesRes.value.data.totalPages);
    hasPreviousPage = articlesRes.value.data.hasPreviousPage;
    hasNextPage = articlesRes.value.data.hasNextPage;
  } else {
    loadError =
      articlesRes.reason instanceof Error
        ? articlesRes.reason.message
        : "Không thể tải danh sách bài viết từ Backend.";
  }

  if (taxonomyRes.status === "fulfilled") {
    topics = taxonomyRes.value;
  }

  const activeTopic = topicId ? topics.find((t) => t.id === topicId) : undefined;
  const activeCategory = categoryId
    ? topics.flatMap((t) => t.aspects).flatMap((a) => a.categories).find((c) => c.id === categoryId)
    : undefined;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <FileText className="h-4 w-4" />
            Open Knowledge Catalog · SSR
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Thư Viện Bài Viết Tri Thức
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Kết xuất phía máy chủ chuẩn SEO, liên thông trực tiếp với Cây Tri Thức 4 cấp và gói xuất bản ZIP.
          </p>
        </div>

        <form method="GET" action="/articles" className="flex w-full max-w-md items-center gap-2">
          {categoryId ? <input type="hidden" name="categoryId" value={categoryId} /> : null}
          {topicId ? <input type="hidden" name="topicId" value={topicId} /> : null}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              name="q"
              defaultValue={searchTerm ?? ""}
              placeholder="Tìm theo tiêu đề, tóm tắt, từ khóa..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <select name="pageSize" defaultValue={pageSize} aria-label="Số bài mỗi trang"
            className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm">
            {[10, 20, 50].map((size) => <option key={size} value={size}>{size} bài</option>)}
          </select>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Tìm
          </button>
        </form>
      </div>

      {/* Active Filter Chips */}
      {(searchTerm || activeTopic || activeCategory) ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-500">Đang lọc:</span>
          {activeTopic ? (
            <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">
              Topic: {activeTopic.title}
            </span>
          ) : null}
          {activeCategory ? (
            <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
              Category: {activeCategory.title}
            </span>
          ) : null}
          {searchTerm ? (
            <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
              Từ khóa: &ldquo;{searchTerm}&rdquo;
            </span>
          ) : null}
          <Link href="/articles" className="ml-1 font-semibold text-rose-600 hover:underline">
            Xóa bộ lọc
          </Link>
        </div>
      ) : null}

      {loadError ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Không thể kết nối Backend API lúc SSR: <span className="font-mono text-xs">{loadError}</span>
        </div>
      ) : null}

      {loadError ? null : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {totalCount > 0 ? "Trang này không có bài viết." : "Không tìm thấy bài viết công khai nào khớp điều kiện lọc."}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((article) => (
            <article
              key={article.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <Link
                    href={buildArticlesHref({ categoryId: article.categoryId, pageSize })}
                    className="truncate rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    {article.categoryTitle}
                  </Link>
                  <span className="inline-flex shrink-0 items-center gap-1 text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    {article.readingTimeMinutes} phút
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold leading-snug text-slate-900">
                  <Link href={`/articles/${article.slug}`} className="hover:text-indigo-600">
                    {article.title}
                  </Link>
                </h2>

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                  {article.summary || "Bài viết tri thức chuẩn Markdown AST trong The Ecosystem."}
                </p>
              </div>

              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                {article.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {article.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        <Tag className="h-3 w-3 text-slate-400" />
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="truncate font-medium text-slate-700">{article.authorName}</span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Eye className="h-3.5 w-3.5 text-slate-400" />
                    {article.viewCount}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalCount > 0 ? (
        <div className="flex items-center justify-between border-t border-slate-200 pt-5 text-xs text-slate-600">
          <span>
            Trang <strong>{pageNumber}</strong> / {totalPages} · Tổng{" "}
            <strong>{totalCount}</strong> bài viết
          </span>
          <div className="flex items-center gap-2">
            {hasPreviousPage ? (
              <Link
                href={buildArticlesHref({
                  q: searchTerm,
                  categoryId,
                  topicId,
                  pageSize,
                  page: Math.min(pageNumber - 1, totalPages)
                })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Trước
              </Link>
            ) : <button type="button" disabled className="px-3 py-1.5 text-slate-400">Trước</button>}
            {hasNextPage ? (
              <Link
                href={buildArticlesHref({
                  q: searchTerm,
                  categoryId,
                  topicId,
                  pageSize,
                  page: pageNumber + 1
                })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sau
              </Link>
            ) : <button type="button" disabled className="px-3 py-1.5 text-slate-400">Sau</button>}
          </div>
        </div>
      ) : null}
    </div>
  );
}
