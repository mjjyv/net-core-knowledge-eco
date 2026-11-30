import { ArticleStatus, type ArticleResponseDto, type TopicOverviewDto } from "@ecosystem/contracts";
import { ArrowLeft, ArrowRight, BookOpenText, Clock, Eye, FileText, GitBranch, Search, Sigma, Tag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArticleLikeButton } from "@/components/articles/ArticleLikeButton";
import {
  formatRoleLabel,
  formatVietnameseDate,
  getAuthorInitials,
  resolveArticleMetrics
} from "@/lib/article-metadata";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thư Viện Bài Viết Tri Thức",
  description:
    "Tra cứu toàn bộ bài viết kỹ thuật kèm công thức Toán học, sơ đồ kiến trúc và gói lưu trữ ngoại tuyến."
};

interface ArticlesPageProps {
  searchParams: Promise<{
    q?: string;
    categoryId?: string;
    topicId?: string;
    authorId?: string;
    page?: string;
  }>;
}

function buildArticlesHref(params: {
  q?: string;
  categoryId?: string;
  topicId?: string;
  authorId?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.categoryId) sp.set("categoryId", params.categoryId);
  if (params.topicId) sp.set("topicId", params.topicId);
  if (params.authorId) sp.set("authorId", params.authorId);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/articles?${qs}` : "/articles";
}

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const sp = await searchParams;
  const searchTerm = sp.q?.trim() || undefined;
  const categoryId = sp.categoryId?.trim() || undefined;
  const topicId = sp.topicId?.trim() || undefined;
  const authorId = sp.authorId?.trim() || undefined;
  const pageNumber = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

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
        authorId,
        pageNumber,
        pageSize: 12,
        status: ArticleStatus.Published
      },
      { cache: "no-store" }
    ),
    api.taxonomy.getOverview({ cache: "no-store" })
  ]);

  if (articlesRes.status === "fulfilled") {
    items = articlesRes.value.data.items;
    totalCount = articlesRes.value.data.totalCount;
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

  const allCategories = topics.flatMap((t) =>
    t.aspects.flatMap((a) =>
      a.categories.map((c) => ({
        ...c,
        topicTitle: t.title
      }))
    )
  );
  const activeTopic = topicId ? topics.find((t) => t.id === topicId) : undefined;
  const activeCategory = categoryId
    ? allCategories.find((c) => c.id === categoryId)
    : undefined;
  const activeAuthorName = authorId ? items[0]?.authorName : undefined;

  return (
    <div className="min-h-full">
      {/* Header & Search Band */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                <FileText className="h-3.5 w-3.5" />
                Kho bài viết học thuật
              </span>
              <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Thư Viện Bài Viết Tri Thức
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)] sm:text-base">
                Đọc trực tuyến với đầy đủ thông tin tác giả, ngày xuất bản, độ dài và công cụ lưu trữ ngoại tuyến.
              </p>
            </div>

            <form method="GET" action="/articles" className="flex w-full max-w-md items-center gap-2">
              {categoryId ? <input type="hidden" name="categoryId" value={categoryId} /> : null}
              {topicId ? <input type="hidden" name="topicId" value={topicId} /> : null}
              {authorId ? <input type="hidden" name="authorId" value={authorId} /> : null}
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  name="q"
                  defaultValue={searchTerm ?? ""}
                  placeholder="Tìm theo tiêu đề, tóm tắt, từ khóa..."
                  className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                Tìm
              </button>
            </form>
          </div>

          {/* Substack-style Category Pill Strip */}
          {allCategories.length > 0 ? (
            <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <Link
                href={buildArticlesHref({ q: searchTerm })}
                className={`inline-flex shrink-0 items-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  !categoryId && !topicId && !authorId
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                Tất cả
              </Link>
              {allCategories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <Link
                    key={cat.id}
                    href={buildArticlesHref({ q: searchTerm, categoryId: cat.id })}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-primary)] font-semibold text-[var(--accent-on-primary)]"
                        : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>{cat.title}</span>
                    <span className="font-mono text-[11px] opacity-75">{cat.articleCount}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {/* Main Content Split: Medium Feed + Context Rail */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {(searchTerm || activeTopic || activeCategory || authorId) ? (
          <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] pb-4 text-xs">
            <span className="font-medium text-[var(--text-muted)]">Đang lọc:</span>
            {activeTopic ? (
              <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--accent-primary)]">
                Chủ đề: {activeTopic.title}
              </span>
            ) : null}
            {activeCategory ? (
              <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--accent-primary)]">
                Chuyên mục: {activeCategory.title}
              </span>
            ) : null}
            {authorId ? (
              <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--accent-primary)]">
                Tác giả: {activeAuthorName ?? authorId}
              </span>
            ) : null}
            {searchTerm ? (
              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 font-medium text-[var(--text-primary)]">
                Từ khóa: &ldquo;{searchTerm}&rdquo;
              </span>
            ) : null}
            <Link href="/articles" className="ml-1 font-semibold text-rose-600 hover:underline dark:text-rose-400">
              Xóa bộ lọc
            </Link>
          </div>
        ) : null}

        {loadError ? (
          <div className="mb-6 rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
            Không thể tải danh sách bài viết: <span className="font-mono text-xs">{loadError}</span>
          </div>
        ) : null}

        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-12 text-center text-sm text-[var(--text-muted)]">
                Không tìm thấy bài viết công khai nào khớp điều kiện lọc.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6">
                {items.map((article) => {
                  const publishedDate = formatVietnameseDate(article.createdAt);
                  const updatedDate = formatVietnameseDate(article.updatedAt);
                  const metrics = resolveArticleMetrics(article);
                  const initials = getAuthorInitials(article.authorName);

                  return (
                    <article key={article.id} className="py-6 first:pt-6 last:pb-6">
                      {/* Medium/Substack Top Author + Date + Category Byline */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={buildArticlesHref({ authorId: article.authorId })}
                            className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                          >
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[10px] font-bold text-[var(--accent-primary)]">
                              {initials}
                            </span>
                            <span>{article.authorName}</span>
                          </Link>
                          {article.authorRole ? (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              ({formatRoleLabel(article.authorRole)})
                            </span>
                          ) : null}
                          {publishedDate ? (
                            <>
                              <span className="text-[var(--text-muted)]">·</span>
                              <time dateTime={article.createdAt} className="text-[var(--text-muted)]">
                                {publishedDate}
                              </time>
                            </>
                          ) : null}
                          {updatedDate && updatedDate !== publishedDate ? (
                            <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                              (cập nhật {updatedDate})
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {article.topicTitle ? (
                            <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                              {article.topicTitle} ›
                            </span>
                          ) : null}
                          <Link
                            href={`/articles?categoryId=${article.categoryId}`}
                            className="font-semibold text-[var(--accent-primary)] hover:underline"
                          >
                            {article.categoryTitle}
                          </Link>
                        </div>
                      </div>

                      <h2 className="mt-2.5 font-serif text-xl font-bold leading-snug text-[var(--text-primary)] sm:text-2xl">
                        <Link
                          href={`/articles/${article.slug}`}
                          className="transition-colors hover:text-[var(--accent-primary)]"
                        >
                          {article.title}
                        </Link>
                      </h2>

                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
                        {article.summary || "Tài liệu tri thức kèm mã nguồn, công thức Toán học và sơ đồ minh họa."}
                      </p>

                      {/* Rich Editorial Footer Metrics */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {article.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                            >
                              <Tag className="h-3 w-3 opacity-60" />
                              {tag}
                            </span>
                          ))}
                          {metrics.hasMath ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                              <Sigma className="h-3 w-3 text-[var(--accent-primary)]" />
                              Công thức
                            </span>
                          ) : null}
                          {metrics.hasDiagrams ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                              <GitBranch className="h-3 w-3 text-[var(--accent-primary)]" />
                              Sơ đồ
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-3.5 text-xs text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {article.readingTimeMinutes} phút
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <BookOpenText className="h-3.5 w-3.5" />
                            ~{metrics.wordCount.toLocaleString("vi-VN")} từ
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Eye className="h-3.5 w-3.5" />
                            {article.viewCount}
                          </span>
                          <ArticleLikeButton
                            articleId={article.id}
                            initialLikeCount={article.likeCount ?? 0}
                            compact
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {totalCount > 0 ? (
              <div className="mt-6 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>
                  Trang <strong className="text-[var(--text-primary)]">{pageNumber}</strong> / {totalPages} · Tổng{" "}
                  <strong className="text-[var(--text-primary)]">{totalCount}</strong> bài viết
                </span>
                <div className="flex items-center gap-2">
                  {hasPreviousPage ? (
                    <Link
                      href={buildArticlesHref({
                        q: searchTerm,
                        categoryId,
                        topicId,
                        authorId,
                        page: pageNumber - 1
                      })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Trước
                    </Link>
                  ) : null}
                  {hasNextPage ? (
                    <Link
                      href={buildArticlesHref({
                        q: searchTerm,
                        categoryId,
                        topicId,
                        authorId,
                        page: pageNumber + 1
                      })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Sau
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Context Rail */}
          <aside className="lg:col-span-4 lg:border-l lg:border-[var(--border-hairline)] lg:pl-8">
            <div className="sticky top-24 space-y-6">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Chủ đề nổi bật
                </h2>
                <ul className="mt-3 space-y-2">
                  {topics.map((topic) => {
                    const selected = topicId === topic.id;
                    return (
                      <li key={topic.id}>
                        <Link
                          href={buildArticlesHref({ q: searchTerm, topicId: topic.id })}
                          className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                            selected
                              ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                              : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          {topic.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="border-t border-[var(--border-hairline)] pt-5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Lối tắt học tập
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Lưu bài viết bất kỳ vào không gian PKM cá nhân của tài khoản bạn để đọc ngoại tuyến và liên kết hai chiều.
                </p>
                <Link
                  href="/workspace"
                  className="mt-3 inline-flex items-center text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Mở PKM Workspace →
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
