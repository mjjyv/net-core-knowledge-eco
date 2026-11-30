import {
  ArticleStatus,
  type ArticleResponseDto,
  type HealthStatusDto,
  type TopicOverviewDto
} from "@ecosystem/contracts";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  HardDrive,
  Layers,
  Radio,
  ServerOff
} from "lucide-react";
import Link from "next/link";
import { TaxonomyTreeGrid } from "@/components/taxonomy/TaxonomyTreeGrid";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

async function loadPortalOverview(): Promise<{
  health: HealthStatusDto | null;
  topics: TopicOverviewDto[];
  recentArticles: ArticleResponseDto[];
  backendOnline: boolean;
}> {
  const api = createServerApiClient();
  const [healthRes, overviewRes, articlesRes] = await Promise.allSettled([
    api.health({ cache: "no-store" }),
    api.taxonomy.getOverview({ cache: "no-store" }),
    api.articles.getPagedWithMeta(
      { pageNumber: 1, pageSize: 4, status: ArticleStatus.Published },
      { cache: "no-store" }
    )
  ]);

  const health = healthRes.status === "fulfilled" ? healthRes.value : null;
  const topics = overviewRes.status === "fulfilled" ? overviewRes.value : [];
  const recentArticles =
    articlesRes.status === "fulfilled" ? articlesRes.value.data.items : [];

  return {
    health,
    topics,
    recentArticles,
    backendOnline:
      healthRes.status === "fulfilled" ||
      overviewRes.status === "fulfilled" ||
      articlesRes.status === "fulfilled"
  };
}

export default async function HomePage() {
  const { health, topics, recentArticles, backendOnline } = await loadPortalOverview();

  const totalAspects = topics.reduce((sum, t) => sum + t.aspects.length, 0);
  const totalCategories = topics.reduce(
    (sum, t) => sum + t.aspects.reduce((aSum, a) => aSum + a.categories.length, 0),
    0
  );
  const totalArticles = topics.reduce(
    (sum, t) =>
      sum +
      t.aspects.reduce(
        (aSum, a) => aSum + a.categories.reduce((cSum, c) => cSum + c.articleCount, 0),
        0
      ),
    0
  );

  return (
    <div className="min-h-full">
      {/* Band 1: Hero Editorial Split */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-16">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              The Ecosystem · Thư viện tri thức mở
            </span>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl sm:leading-[1.12]">
              Đọc sâu, ghi chú có cấu trúc và học tập cộng tác
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Khám phá kho tài liệu kỹ thuật phân tầng 4 cấp độ, lưu trữ ghi chú cá nhân ngoại tuyến theo mô hình Local-First và trao đổi trực tiếp trong phòng học thời gian thực.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/articles"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                Khám phá Bài viết
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/taxonomy"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
              >
                <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
                Cây Tri Thức
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center px-3 py-2 text-sm font-medium text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--accent-primary)] hover:underline"
              >
                Đăng nhập tài khoản
              </Link>
            </div>
          </div>

          {/* Flat 1-Layer Telemetry Overview */}
          <aside className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 p-6 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Trạng thái cổng tri thức</span>
              </div>
              {backendOnline ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  <ServerOff className="h-3.5 w-3.5" />
                  Offline
                </span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-3 divide-x divide-[var(--border-hairline)] text-center">
              <div className="px-2">
                <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">
                  {topics.length}
                </div>
                <div className="mt-0.5 text-xs text-[var(--text-muted)]">Chủ đề</div>
              </div>
              <div className="px-2">
                <div className="font-mono text-2xl font-bold text-[var(--text-primary)]">
                  {totalAspects}/{totalCategories}
                </div>
                <div className="mt-0.5 text-xs text-[var(--text-muted)]">Khía cạnh / Mục</div>
              </div>
              <div className="px-2">
                <div className="font-mono text-2xl font-bold text-[var(--accent-primary)]">
                  {totalArticles}
                </div>
                <div className="mt-0.5 text-xs text-[var(--text-muted)]">Bài viết</div>
              </div>
            </div>

            {health ? (
              <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3.5 text-xs text-[var(--text-muted)]">
                <span>Máy chủ dữ liệu</span>
                <span className="font-mono text-[var(--text-secondary)]">
                  {health.service} · {health.environment}
                </span>
              </div>
            ) : (
              <p className="mt-4 border-t border-[var(--border-hairline)] pt-3 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
                Chưa kết nối được dịch vụ API dữ liệu trong lúc kết xuất máy chủ.
              </p>
            )}
          </aside>
        </div>
      </section>

      {/* Band 2: Editorial Article Stream */}
      {recentArticles.length > 0 ? (
        <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                  Bài Viết Mới Xuất Bản
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Tuyển chọn tài liệu học thuật kèm công thức, sơ đồ kiến trúc và gói Markdown ngoại tuyến.
                </p>
              </div>
              <Link
                href="/articles"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)]"
              >
                Xem toàn bộ thư viện
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {recentArticles.map((article) => (
                <article key={article.id} className="grid gap-3 py-5 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-9">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Link
                        href={`/articles?categoryId=${article.categoryId}`}
                        className="font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        {article.categoryTitle}
                      </Link>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-muted)]">{article.authorName}</span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-xl font-bold leading-snug text-[var(--text-primary)]">
                      <Link
                        href={`/articles/${article.slug}`}
                        className="transition-colors hover:text-[var(--accent-primary)]"
                      >
                        {article.title}
                      </Link>
                    </h3>
                    {article.summary ? (
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {article.summary}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] md:col-span-3 md:justify-end">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {article.readingTimeMinutes} phút đọc
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Eye className="h-3.5 w-3.5" />
                      {article.viewCount}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Band 3: Taxonomy Overview */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Bản Đồ Cây Tri Thức
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Hệ thống phân loại rõ ràng theo Chủ đề, Khía cạnh và từng Chuyên mục chuyên sâu.
              </p>
            </div>
            <Link
              href="/taxonomy"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)]"
            >
              Mở toàn bộ Cây Tri Thức
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <TaxonomyTreeGrid topics={topics} maxTopics={4} />
        </div>
      </section>

      {/* Band 4: Learning & Collaboration Workspaces */}
      <section className="bg-[var(--bg-subtle)]/65">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">
            Công Cụ Học Tập & Thực Hành
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <Link
              href="/workspace"
              className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--accent-primary)]"
            >
              <HardDrive className="h-5 w-5 text-[var(--accent-primary)]" />
              <h3 className="mt-3 font-serif text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                PKM Workspace Ngoại Tuyến
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Ghi chú Markdown hai chiều với [[Wikilinks]], đồ thị liên kết và đồng bộ thư mục cục bộ.
              </p>
            </Link>

            <Link
              href="/classroom"
              className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--accent-primary)]"
            >
              <Radio className="h-5 w-5 text-[var(--accent-primary)]" />
              <h3 className="mt-3 font-serif text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                Phòng Học Tương Tác
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Theo dõi slide đồng bộ, con trỏ trực tiếp, giơ tay phát biểu và đồng soạn thảo nhóm.
              </p>
            </Link>

            <Link
              href="/playground"
              className="group rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--accent-primary)]"
            >
              <Code2 className="h-5 w-5 text-[var(--accent-primary)]" />
              <h3 className="mt-3 font-serif text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                Markdown & Math Playground
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Thử nghiệm nhanh công thức Toán LaTeX, sơ đồ Mermaid và khối HTML cô lập an toàn.
              </p>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
