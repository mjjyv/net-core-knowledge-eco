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

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <FolderTree className="h-4 w-4" />
            Knowledge Architecture · Phase 18 Core
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Cây Tri Thức Phân Tầng (Topic → Aspect → Category)
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Cấu trúc tri thức được kết xuất từ máy chủ Next.js (SSR), chuẩn bị liên kết tới trình biên dịch bài viết AST ở Phase 19.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
          Tổng chủ đề: <span className="font-bold text-slate-900">{topics.length}</span>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Không thể kết nối Backend API lúc SSR: <span className="font-mono text-xs">{error}</span>
        </div>
      ) : null}

      <TaxonomyTreeGrid topics={topics} />
    </div>
  );
}
