import type { TopicOverviewDto } from "@ecosystem/contracts";
import { BookText, FolderTree, Layers } from "lucide-react";
import Link from "next/link";

interface TaxonomyTreeGridProps {
  topics: TopicOverviewDto[];
  maxTopics?: number;
}

export function TaxonomyTreeGrid({ topics, maxTopics }: TaxonomyTreeGridProps) {
  const visibleTopics = maxTopics ? topics.slice(0, maxTopics) : topics;

  if (visibleTopics.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        Chưa có dữ liệu Cây Tri Thức nào từ máy chủ Backend. Hãy khởi động{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
          Ecosystem.WebAPI
        </code>{" "}
        để tải dữ liệu seed mặc định.
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {visibleTopics.map((topic) => (
        <section
          key={topic.id}
          className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                <FolderTree className="h-3.5 w-3.5" />
                Topic · {topic.slug}
              </span>
              <h3 className="mt-2 text-lg font-bold text-slate-900">
                <Link
                  href={`/articles?topicId=${topic.id}`}
                  className="hover:text-indigo-600 hover:underline"
                >
                  {topic.title}
                </Link>
              </h3>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {topic.aspects.length} khía cạnh
            </span>
          </div>

          {topic.description ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{topic.description}</p>
          ) : null}

          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            {topic.aspects.map((aspect) => (
              <div key={aspect.id} className="rounded-xl bg-slate-50 p-3.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Layers className="h-4 w-4 text-emerald-600" />
                  <span>{aspect.title}</span>
                </div>

                {aspect.categories.length > 0 ? (
                  <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                    {aspect.categories.map((cat) => (
                      <li key={cat.id}>
                        <Link
                          href={`/articles?categoryId=${cat.id}`}
                          className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate font-medium">
                            <BookText className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                            <span className="truncate">{cat.title}</span>
                          </span>
                          <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                            {cat.articleCount}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-400">Chưa có chuyên mục con.</p>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
