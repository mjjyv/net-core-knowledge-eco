import type { TopicOverviewDto } from "@ecosystem/contracts";
import type { Metadata } from "next";
import { FolderTree } from "lucide-react";
import { TaxonomyTreeGrid } from "@/components/taxonomy/TaxonomyTreeGrid";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cây Tri Thức 4 Cấp"
};

async function fetchTaxonomy(): Promise<{ topics: TopicOverviewDto[]; error: string | null }> {
  try {
    const api = createServerApiClient();
    const topics = await api.taxonomy.getOverview({ cache: "no-store" });
    return { topics, error: null };
  } catch (err) {
    return {
      topics: [],
      error: err instanceof Error ? err.message : "Không thể tải Cây Tri Thức từ Backend API."
    };
  }
}

export default async function TaxonomyPage() {
  const { topics, error } = await fetchTaxonomy();
  const totalCategories = topics.reduce(
    (sum, t) => sum + t.aspects.reduce((aSum, a) => aSum + a.categories.length, 0),
    0
  );

  return (
    <div className="min-h-full">
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-4 py-10 sm:flex-row sm:items-end sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              <FolderTree className="h-3.5 w-3.5" />
              Cấu trúc phân tầng
            </span>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Cây Tri Thức Phân Tầng
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
              Điều hướng hệ thống tri thức theo cấu trúc Chủ đề (Topic) → Khía cạnh (Aspect) → Chuyên mục (Category). Chọn chuyên mục bất kỳ để mở danh sách bài viết tương ứng.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4 border-l border-[var(--border-hairline)] pl-4 text-sm">
            <div>
              <div className="font-mono text-lg font-bold text-[var(--text-primary)]">{topics.length}</div>
              <div className="text-xs text-[var(--text-muted)]">Chủ đề</div>
            </div>
            <div>
              <div className="font-mono text-lg font-bold text-[var(--accent-primary)]">
                {totalCategories}
              </div>
              <div className="text-xs text-[var(--text-muted)]">Chuyên mục</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {error ? (
          <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
            Không thể tải dữ liệu Cây Tri Thức: <span className="font-mono text-xs">{error}</span>
          </div>
        ) : null}

        <TaxonomyTreeGrid topics={topics} />
      </section>
    </div>
  );
}
