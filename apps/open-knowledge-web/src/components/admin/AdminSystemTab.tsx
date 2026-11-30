"use client";

import type {
  ConfigEnvironmentInfoDto,
  ConfigOptionsReportDto,
  DatabaseStatusReportDto,
  TopicOverviewDto
} from "@ecosystem/contracts";
import { CheckCircle2, Database, FolderTree, Server, ShieldAlert } from "lucide-react";
import Link from "next/link";

interface AdminSystemTabProps {
  dbStatus: DatabaseStatusReportDto | null;
  envInfo: ConfigEnvironmentInfoDto | null;
  optionsReport: ConfigOptionsReportDto | null;
  topics: TopicOverviewDto[];
}

export function AdminSystemTab({
  dbStatus,
  envInfo,
  optionsReport,
  topics
}: AdminSystemTabProps) {
  const counts = dbStatus?.recordCounts;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Database Diagnostics */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]">
            <Database className="h-5 w-5 text-[var(--accent-primary)]" />
            Chẩn đoán Cơ sở dữ liệu
          </h2>
          {dbStatus?.canConnect ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đã kết nối
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Mất kết nối
            </span>
          )}
        </div>

        <dl className="mt-4 space-y-2 text-xs">
          <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
            <dt className="text-[var(--text-muted)]">EF Core Provider</dt>
            <dd className="font-mono font-semibold text-[var(--text-primary)]">
              {dbStatus?.provider ?? optionsReport?.databaseProvider ?? "—"}
            </dd>
          </div>
          <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
            <dt className="text-[var(--text-muted)]">Chuỗi kết nối (đã che mật khẩu)</dt>
            <dd className="max-w-[260px] truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {optionsReport?.maskedConnectionString ?? "—"}
            </dd>
          </div>
        </dl>

        {counts ? (
          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            {[
              { label: "Topics", value: counts.topics },
              { label: "Aspects", value: counts.aspects },
              { label: "Categories", value: counts.categories },
              { label: "Articles", value: counts.articles },
              { label: "Users", value: counts.users },
              { label: "Sessions", value: counts.classroomSessions },
              { label: "Students", value: counts.students }
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5"
              >
                <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                <div className="mt-0.5 font-mono text-base font-bold text-[var(--text-primary)]">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {dbStatus?.appliedMigrations && dbStatus.appliedMigrations.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Migrations đã áp dụng ({dbStatus.appliedMigrations.length})
            </h3>
            <ul className="mt-2 space-y-1 font-mono text-[11px] text-[var(--text-secondary)]">
              {dbStatus.appliedMigrations.map((mig) => (
                <li key={mig} className="rounded bg-[var(--bg-canvas)] px-2.5 py-1">
                  {mig}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* Environment & Taxonomy */}
      <div className="space-y-6">
        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]">
            <Server className="h-5 w-5 text-[var(--accent-primary)]" />
            Môi trường &amp; Feature Flags
          </h2>
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
              <dt className="text-[var(--text-muted)]">Môi trường</dt>
              <dd className="font-mono font-semibold text-[var(--text-primary)]">
                {envInfo?.environmentName ?? optionsReport?.environmentName ?? "—"}
              </dd>
            </div>
            <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
              <dt className="text-[var(--text-muted)]">Auto Migration</dt>
              <dd className="font-mono text-[var(--text-primary)]">
                {envInfo?.features.enableAutoMigration ? "Bật" : "Tắt"}
              </dd>
            </div>
            <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
              <dt className="text-[var(--text-muted)]">Swagger / OpenAPI</dt>
              <dd className="font-mono text-[var(--text-primary)]">
                {envInfo?.features.enableSwagger ? "Bật" : "Tắt"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Default PageSize</dt>
              <dd className="font-mono text-[var(--text-primary)]">
                {envInfo?.features.defaultPageSize ?? 20}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]">
              <FolderTree className="h-5 w-5 text-[var(--accent-primary)]" />
              Cây Tri Thức ({topics.length} Topics)
            </h2>
            <Link
              href="/studio/taxonomy"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Chỉnh sửa cây →
            </Link>
          </div>
          <ul className="mt-3 space-y-2 text-xs">
            {topics.map((topic) => {
              const topicArticleCount = topic.aspects.reduce(
                (aSum, aspect) =>
                  aSum + aspect.categories.reduce((cSum, cat) => cSum + cat.articleCount, 0),
                0
              );
              return (
                <li
                  key={topic.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"
                >
                  <span className="font-semibold text-[var(--text-primary)]">{topic.title}</span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {topic.aspects.length} aspects · {topicArticleCount} bài
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
