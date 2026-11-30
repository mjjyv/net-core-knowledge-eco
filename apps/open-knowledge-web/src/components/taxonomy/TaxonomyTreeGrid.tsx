import type { TopicOverviewDto } from "@ecosystem/contracts";
import { ArrowUpRight, BookText, FolderTree, Layers } from "lucide-react";
import Link from "next/link";

interface TaxonomyTreeGridProps {
  topics: TopicOverviewDto[];
  maxTopics?: number;
}

export function TaxonomyTreeGrid({ topics, maxTopics }: TaxonomyTreeGridProps) {
  const visibleTopics = maxTopics ? topics.slice(0, maxTopics) : topics;

  if (visibleTopics.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
        Chưa có dữ liệu Cây Tri Thức từ máy chủ Backend. Hãy kiểm tra dịch vụ API để hiển thị dữ liệu.
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {visibleTopics.map((topic) => {
        const topicArticleTotal = topic.aspects.reduce(
          (sum, aspect) =>
            sum + aspect.categories.reduce((catSum, cat) => catSum + cat.articleCount, 0),
          0
        );

        return (
          <section
            key={topic.id}
            className="flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--border-strong)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                  <FolderTree className="h-3.5 w-3.5 shrink-0" />
                  <span>Chủ đề · {topic.slug}</span>
                </span>
                <h3 className="mt-1.5 font-serif text-xl font-bold tracking-tight text-[var(--text-primary)]">
                  <Link
                    href={`/articles?topicId=${topic.id}`}
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent-primary)]"
                  >
                    <span>{topic.title}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 opacity-60" />
                  </Link>
                </h3>
                {topic.description ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {topic.description}
                  </p>
                ) : null}
              </div>

              <div className="shrink-0 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                {topic.aspects.length} khía cạnh · {topicArticleTotal} bài
              </div>
            </div>

            <div className="mt-4 divide-y divide-[var(--border-hairline)]">
              {topic.aspects.map((aspect) => (
                <div key={aspect.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    <span>{aspect.title}</span>
                  </div>

                  {aspect.categories.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {aspect.categories.map((cat) => (
                        <li key={cat.id}>
                          <Link
                            href={`/articles?categoryId=${cat.id}`}
                            className="group flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                          >
                            <span className="flex min-w-0 items-center gap-2 font-medium">
                              <BookText className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-primary)]" />
                              <span className="leading-snug">{cat.title}</span>
                            </span>
                            <span className="shrink-0 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--text-secondary)] group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent-primary)]">
                              {cat.articleCount} bài
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">Chưa có chuyên mục con.</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
