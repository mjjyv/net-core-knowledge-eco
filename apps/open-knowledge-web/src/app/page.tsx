import type { HealthStatusDto, TopicOverviewDto } from "@ecosystem/contracts";
import { Activity, ArrowRight, CheckCircle2, Database, Layers, Lock, ServerOff } from "lucide-react";
import Link from "next/link";
import { TaxonomyTreeGrid } from "@/components/taxonomy/TaxonomyTreeGrid";
import { createServerApiClient } from "@/lib/server-api";

export const dynamic = "force-dynamic";

async function loadPortalOverview(): Promise<{
  health: HealthStatusDto | null;
  topics: TopicOverviewDto[];
  backendOnline: boolean;
}> {
  const api = createServerApiClient();
  const [healthRes, overviewRes] = await Promise.allSettled([
    api.health({ cache: "no-store" }),
    api.taxonomy.getOverview({ cache: "no-store" })
  ]);

  const health = healthRes.status === "fulfilled" ? healthRes.value : null;
  const topics = overviewRes.status === "fulfilled" ? overviewRes.value : [];
  return {
    health,
    topics,
    backendOnline: healthRes.status === "fulfilled" || overviewRes.status === "fulfilled"
  };
}

export default async function HomePage() {
  const { health, topics, backendOnline } = await loadPortalOverview();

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
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Phase 18 · Monorepo Contracts & Web Portal Core
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Cổng Thư Viện Tri Thức Mở{" "}
              <span className="text-indigo-600">The Ecosystem</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              Nền tảng kết hợp kết xuất SSR trên Next.js 15 App Router, hợp đồng định kiểu tĩnh{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                @ecosystem/contracts
              </code>
              , xác thực JWT + Refresh Token Rotation an toàn qua HttpOnly BFF Cookie và hệ thống API ASP.NET Core 8.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/taxonomy"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                Khám phá Cây Tri Thức
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Lock className="h-4 w-4 text-slate-500" />
                Đăng nhập & Kiểm chứng Claims
              </Link>
            </div>
          </div>

          {/* Live Backend Telemetry Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Activity className="h-4 w-4 text-indigo-600" />
                Trạng thái ASP.NET Core WebAPI (SSR)
              </div>
              {backendOnline ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <ServerOff className="h-3.5 w-3.5" />
                  Offline
                </span>
              )}
            </div>

            {health ? (
              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Service</dt>
                  <dd className="font-mono font-semibold text-slate-800">{health.service}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Environment</dt>
                  <dd className="font-mono text-slate-700">{health.environment}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Active Backend Phase</dt>
                  <dd className="mt-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                    {health.phase}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-4 text-xs leading-relaxed text-amber-800">
                Không thể kết nối tới Backend API trong lúc SSR. Khởi chạy{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  dotnet run --project src/Ecosystem.WebAPI
                </code>{" "}
                rồi tải lại trang để xem dữ liệu trực tiếp.
              </p>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200 pt-4 text-center">
              <div className="rounded-xl bg-white p-2.5 border border-slate-200/70">
                <div className="text-lg font-bold text-slate-900">{topics.length}</div>
                <div className="text-[11px] text-slate-500">Topics</div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-slate-200/70">
                <div className="text-lg font-bold text-slate-900">
                  {totalAspects}/{totalCategories}
                </div>
                <div className="text-[11px] text-slate-500">Aspect / Cat</div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-slate-200/70">
                <div className="text-lg font-bold text-indigo-600">{totalArticles}</div>
                <div className="text-[11px] text-slate-500">Articles</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Taxonomy SSR Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Database className="h-5 w-5 text-indigo-600" />
              Cây Tri Thức 4 Cấp (Kết Xuất SSR)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Truy vấn trực tiếp từ{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                GET /api/v1/taxonomy/overview
              </code>{" "}
              qua Server Component.
            </p>
          </div>
          <Link
            href="/taxonomy"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Xem toàn bộ
            <Layers className="h-4 w-4" />
          </Link>
        </div>

        <TaxonomyTreeGrid topics={topics} maxTopics={4} />
      </section>
    </div>
  );
}
