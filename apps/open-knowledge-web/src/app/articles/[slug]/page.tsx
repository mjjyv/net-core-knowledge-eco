import { EcosystemApiError, type ArticleDetailResponseDto } from "@ecosystem/contracts";
import {
  RichContentRenderer,
  extractTableOfContents,
  parseMarkdownBlocks
} from "@ecosystem/rich-content";
import { highlightCodeBlocks } from "@ecosystem/rich-content/server";
import {
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileArchive,
  Hash,
  ListTree,
  ShieldCheck,
  Tag
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleWorkspaceActions } from "@/components/articles/ArticleWorkspaceActions";
import { getPublicApiBaseUrl } from "@/lib/api-config";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

interface ArticleDetailPageProps {
  params: Promise<{ slug: string }>;
}

async function loadArticleBySlug(slug: string): Promise<ArticleDetailResponseDto | null> {
  const api = createServerApiClient();
  try {
    return await api.articles.getBySlug(slug, { cache: "no-store" });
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
    const article = await loadArticleBySlug(slug);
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
        description: article.summary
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
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          Không thể tải bài viết từ máy chủ lúc SSR: <code className="font-mono text-xs">{backendError}</code>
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
  const publicApiBase = getPublicApiBaseUrl();
  const exportZipHref = `${publicApiBase}/api/v1/articles/${encodeURIComponent(article.id)}/export-zip`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* 4-Tier Knowledge Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-indigo-600">
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <Link href={`/articles?topicId=${article.topicId}`} className="hover:text-indigo-600">
          {article.topicTitle}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="text-slate-600">{article.aspectTitle}</span>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <Link
          href={`/articles?categoryId=${article.categoryId}`}
          className="font-semibold text-indigo-700 hover:underline"
        >
          {article.categoryTitle}
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Article Content */}
        <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10 lg:col-span-8 xl:col-span-9">
          <header className="border-b border-slate-200 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                AST Rendered · {article.blocks.length} blocks
              </span>

              <ArticleWorkspaceActions
                articleId={article.id}
                slug={article.slug}
                title={article.title}
                exportZipHref={exportZipHref}
              />
            </div>

            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {article.title}
            </h1>

            {article.summary ? (
              <p className="mt-3 text-base leading-relaxed text-slate-600">{article.summary}</p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">Tác giả: {article.authorName}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {article.readingTimeMinutes} phút đọc
              </span>
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {article.viewCount} lượt xem
              </span>
              {article.contentSha256 ? (
                <span
                  className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600"
                  title={article.contentSha256}
                >
                  <Hash className="h-3 w-3" />
                  sha256:{article.contentSha256.slice(0, 12)}
                </span>
              ) : null}
            </div>

            {article.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {article.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <Tag className="h-3 w-3 text-slate-400" />
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </header>

          <div className="mt-8">
            <RichContentRenderer
              markdown={article.markdownContent}
              serverBlocks={article.blocks}
              highlightedCode={highlightedCode}
              apiBaseUrl={publicApiBase}
            />
          </div>
        </article>

        {/* Sticky Sidebar: TOC & Export */}
        <aside className="space-y-5 lg:col-span-4 xl:col-span-3">
          <div className="sticky top-24 space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ListTree className="h-4 w-4 text-indigo-600" />
                Mục lục khối ngữ nghĩa
              </h2>
              {toc.length > 0 ? (
                <ul className="mt-3 space-y-1.5 text-xs">
                  {toc.map((item) => (
                    <li
                      key={item.blockId}
                      style={{ paddingLeft: `${Math.max(0, item.level - 1) * 12}px` }}
                    >
                      <a
                        href={`#${item.blockId}`}
                        className="block rounded-lg px-2 py-1 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-400">Bài viết chưa có tiêu đề phân mục.</p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-xs">
              <h3 className="flex items-center gap-2 font-bold text-slate-900">
                <FileArchive className="h-4 w-4 text-emerald-600" />
                Đồng bộ & Dự phòng
              </h3>
              <p className="mt-2 leading-relaxed">
                Gói ZIP bao gồm <code className="rounded bg-slate-100 px-1 font-mono">.md</code> kèm YAML Frontmatter,{" "}
                <code className="rounded bg-slate-100 px-1 font-mono">article-bundle.json</code> và tệp đính kèm cục bộ.
              </p>
              <a
                href={exportZipHref}
                download
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                Xuất gói Markdown (.zip)
              </a>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}
