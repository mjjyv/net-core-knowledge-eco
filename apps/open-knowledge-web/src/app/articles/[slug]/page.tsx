import { EcosystemApiError, type ArticleDetailResponseDto } from "@ecosystem/contracts";
import {
  RichContentRenderer,
  extractTableOfContents,
  parseMarkdownBlocks
} from "@ecosystem/rich-content";
import { highlightCodeBlocks } from "@ecosystem/rich-content/server";
import {
  ArrowRight,
  BookOpenText,
  Calendar,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileArchive,
  GitBranch,
  ListTree,
  Sigma,
  Tag
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCopyMarkdownButton } from "@/components/articles/ArticleCopyMarkdownButton";
import { ArticleLikeButton } from "@/components/articles/ArticleLikeButton";
import { ArticleShareButton } from "@/components/articles/ArticleShareButton";
import { ArticleWorkspaceActions } from "@/components/articles/ArticleWorkspaceActions";
import { getClientApiBaseUrl } from "@/lib/api-config";
import {
  formatRoleLabel,
  formatVietnameseDate,
  getAuthorInitials,
  resolveArticleMetrics
} from "@/lib/article-metadata";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

interface ArticleDetailPageProps {
  params: Promise<{ slug: string }>;
}

async function loadArticleBySlug(
  slug: string,
  trackView = true
): Promise<ArticleDetailResponseDto | null> {
  const api = createServerApiClient();
  try {
    return await api.articles.getBySlug(slug, { cache: "no-store" }, trackView);
  } catch (err) {
    if (err instanceof EcosystemApiError && err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function generateMetadata({ params }: ArticleDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const article = await loadArticleBySlug(slug, false);
    if (!article) {
      return { title: "Không tìm thấy bài viết" };
    }
    return {
      title: article.title,
      description: article.summary,
      keywords: article.tags,
      openGraph: {
        type: "article",
        title: article.title,
        description: article.summary,
        publishedTime: article.createdAt,
        modifiedTime: article.updatedAt ?? undefined,
        authors: [article.authorName]
      }
    };
  } catch {
    return { title: "Bài viết tri thức" };
  }
}

export default async function ArticleDetailPage({ params }: ArticleDetailPageProps) {
  const { slug } = await params;
  let article: ArticleDetailResponseDto | null = null;
  let backendError: string | null = null;

  try {
    article = await loadArticleBySlug(slug);
  } catch (err) {
    backendError = err instanceof Error ? err.message : "Không thể kết nối Backend WebAPI.";
  }

  if (backendError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-6 text-sm text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          Không thể tải bài viết từ máy chủ: <code className="font-mono text-xs">{backendError}</code>
        </div>
      </div>
    );
  }

  if (!article) {
    notFound();
  }

  const parsedBlocks = parseMarkdownBlocks(article.markdownContent, article.blocks);
  const highlightedCode = await highlightCodeBlocks(parsedBlocks);
  const toc = extractTableOfContents(parsedBlocks);
  const clientApiBase = getClientApiBaseUrl();
  const exportZipHref = `${clientApiBase}/api/v1/articles/${encodeURIComponent(article.id)}/export-zip`;

  const publishedDate = formatVietnameseDate(article.createdAt);
  const updatedDate = formatVietnameseDate(article.updatedAt);
  const metrics = resolveArticleMetrics(article);
  const authorInitials = getAuthorInitials(article.authorName);
  const roleLabel = formatRoleLabel(article.authorRole);

  return (
    <div className="min-h-full bg-[var(--bg-surface)]">
      {/* 4-Tier Knowledge Breadcrumbs */}
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80">
        <nav
          aria-label="Breadcrumb"
          className="mx-auto flex max-w-7xl flex-wrap items-center gap-1.5 px-4 py-3 text-xs text-[var(--text-muted)] sm:px-6 lg:px-8"
        >
          <Link href="/" className="hover:text-[var(--accent-primary)]">
            Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
          <Link href={`/articles?topicId=${article.topicId}`} className="hover:text-[var(--accent-primary)]">
            {article.topicTitle}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
          <span className="text-[var(--text-secondary)]">{article.aspectTitle}</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
          <Link
            href={`/articles?categoryId=${article.categoryId}`}
            className="font-semibold text-[var(--accent-primary)] hover:underline"
          >
            {article.categoryTitle}
          </Link>
        </nav>
      </div>

      {/* Medium 2-Column Reading Split */}
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8">
        <article className="lg:col-span-8">
          <div className="mx-auto max-w-[68ch]">
            <header>
              <Link
                href={`/articles?categoryId=${article.categoryId}`}
                className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)] hover:underline"
              >
                {article.topicTitle} · {article.categoryTitle}
              </Link>

              <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[2.375rem] sm:leading-[1.18]">
                {article.title}
              </h1>

              {article.summary ? (
                <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                  {article.summary}
                </p>
              ) : null}

              {/* Rich Author Avatar & Publishing Metadata Row */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Link
                    href={`/articles?authorId=${article.authorId}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-sm font-bold text-[var(--accent-primary)] transition-transform hover:scale-105"
                  >
                    {authorInitials}
                  </Link>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/articles?authorId=${article.authorId}`}
                        className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                      >
                        {article.authorName}
                      </Link>
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        {roleLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                      {publishedDate ? (
                        <time dateTime={article.createdAt} className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Xuất bản {publishedDate}
                        </time>
                      ) : null}
                      {updatedDate && updatedDate !== publishedDate ? (
                        <>
                          <span>·</span>
                          <span>Cập nhật {updatedDate}</span>
                        </>
                      ) : null}
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {article.readingTimeMinutes} phút đọc
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpenText className="h-3 w-3" />
                        ~{metrics.wordCount.toLocaleString("vi-VN")} từ
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Medium / Substack Action & Metrics Strip */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-y border-[var(--border-hairline)] py-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {article.viewCount} lượt xem
                  </span>
                  {toc.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                      <ListTree className="h-3.5 w-3.5" />
                      {toc.length} phần
                    </span>
                  ) : null}
                  {metrics.hasMath ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px]">
                      <Sigma className="h-3 w-3 text-[var(--accent-primary)]" />
                      Công thức Toán
                    </span>
                  ) : null}
                  {metrics.hasDiagrams ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px]">
                      <GitBranch className="h-3 w-3 text-[var(--accent-primary)]" />
                      Sơ đồ kiến trúc
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ArticleLikeButton
                    articleId={article.id}
                    initialLikeCount={article.likeCount ?? 0}
                  />
                  <ArticleCopyMarkdownButton markdown={article.markdownContent} />
                  <ArticleShareButton title={article.title} slug={article.slug} />
                  <ArticleWorkspaceActions
                    articleId={article.id}
                    slug={article.slug}
                    title={article.title}
                  />
                </div>
              </div>
            </header>

            <div className="mt-8">
              <RichContentRenderer
                markdown={article.markdownContent}
                serverBlocks={article.blocks}
                highlightedCode={highlightedCode}
                apiBaseUrl={clientApiBase}
                downgradeH1
              />
            </div>

            {/* Article Footer Metadata: Tags + Author Card + Publication Context (Medium-style) */}
            <footer className="mt-12 space-y-6 border-t border-[var(--border-hairline)] pt-8">
              {article.tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {article.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/articles?q=${encodeURIComponent(tag)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                    >
                      <Tag className="h-3 w-3 opacity-60" />
                      {tag}
                    </Link>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-sm font-bold text-[var(--accent-primary)]">
                      {authorInitials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Biên soạn bởi
                      </p>
                      <h2 className="truncate font-serif text-base font-bold text-[var(--text-primary)]">
                        {article.authorName}
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">{roleLabel}</p>
                    </div>
                  </div>
                  <Link
                    href={`/articles?authorId=${article.authorId}`}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Xem tất cả bài viết của tác giả
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </section>

                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Chuyên mục kiến thức
                  </p>
                  <h2 className="mt-1 font-serif text-base font-bold text-[var(--text-primary)]">
                    {article.categoryTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {article.topicTitle} › {article.aspectTitle}
                  </p>
                  <Link
                    href={`/articles?categoryId=${article.categoryId}`}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Khám phá chuyên mục này
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </section>
              </div>
            </footer>
          </div>
        </article>

        {/* Right Sticky Context Rail */}
        <aside className="lg:col-span-4 lg:border-l lg:border-[var(--border-hairline)] lg:pl-8">
          <div className="sticky top-24 space-y-6">
            <section>
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <ListTree className="h-4 w-4 text-[var(--accent-primary)]" />
                Mục lục bài viết
              </h2>
              {toc.length > 0 ? (
                <ul className="mt-3 space-y-1 text-xs">
                  {toc.map((item) => (
                    <li
                      key={item.blockId}
                      style={{ paddingLeft: `${Math.max(0, item.level - 1) * 12}px` }}
                    >
                      <a
                        href={`#${item.blockId}`}
                        className="block rounded-md px-2 py-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                      >
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Bài viết chưa có tiêu đề phân mục.
                </p>
              )}
            </section>

            <section className="border-t border-[var(--border-hairline)] pt-5 text-xs text-[var(--text-secondary)]">
              <h2 className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <FileArchive className="h-4 w-4 text-[var(--accent-primary)]" />
                Tải về đọc ngoại tuyến
              </h2>
              <p className="mt-2 leading-relaxed">
                Gói ZIP chứa tệp <code className="rounded bg-[var(--bg-subtle)] px-1 font-mono">.md</code> kèm Frontmatter và các tài nguyên đính kèm cục bộ.
              </p>
              <a
                href={exportZipHref}
                download
                className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <Download className="h-4 w-4 text-[var(--accent-primary)]" />
                Xuất gói Markdown (.zip)
              </a>

              {article.contentSha256 ? (
                <details className="mt-4 text-[11px] text-[var(--text-muted)]">
                  <summary className="cursor-pointer font-medium hover:text-[var(--text-secondary)]">
                    Thông tin toàn vẹn dữ liệu
                  </summary>
                  <div className="mt-2 space-y-1 font-mono break-all">
                    <div>Khối nội dung: {article.blocks.length}</div>
                    <div>Ước lượng từ: {metrics.wordCount.toLocaleString("vi-VN")}</div>
                    <div>SHA-256: {article.contentSha256.slice(0, 16)}…</div>
                  </div>
                </details>
              ) : null}
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}
