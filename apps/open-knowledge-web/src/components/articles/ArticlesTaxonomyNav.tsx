"use client";

import type { TopicOverviewDto } from "@ecosystem/contracts";
import { ChevronDown, FolderTree, Layers } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

interface ArticlesTaxonomyNavProps {
  topics: TopicOverviewDto[];
  searchTerm?: string;
  activeTopicId?: string;
  activeAspectId?: string;
  activeCategoryId?: string;
  hasAuthorFilter?: boolean;
}

function buildHref(params: {
  q?: string;
  topicId?: string;
  aspectId?: string;
  categoryId?: string;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.topicId) sp.set("topicId", params.topicId);
  if (params.aspectId) sp.set("aspectId", params.aspectId);
  if (params.categoryId) sp.set("categoryId", params.categoryId);
  const qs = sp.toString();
  return qs ? `/articles?${qs}` : "/articles";
}

function shortenTopicTitle(title: string): string {
  // Bỏ phần tiếng Anh trong ngoặc đơn trên thanh pill để gọn mắt, giữ đầy đủ trong dropdown
  const cleaned = title.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return cleaned.length > 36 ? `${cleaned.slice(0, 34)}…` : cleaned;
}

export function ArticlesTaxonomyNav({
  topics,
  searchTerm,
  activeTopicId,
  activeAspectId,
  activeCategoryId,
  hasAuthorFilter
}: ArticlesTaxonomyNavProps) {
  const [hoveredTopicId, setHoveredTopicId] = useState<string | null>(null);

  const activeParentTopicId = useMemo(() => {
    if (activeTopicId) return activeTopicId;
    if (activeAspectId) {
      return topics.find((t) => t.aspects.some((a) => a.id === activeAspectId))?.id;
    }
    if (activeCategoryId) {
      return topics.find((t) =>
        t.aspects.some((a) => a.categories.some((c) => c.id === activeCategoryId))
      )?.id;
    }
    return undefined;
  }, [topics, activeTopicId, activeAspectId, activeCategoryId]);

  const hoveredTopic = useMemo(
    () => (hoveredTopicId ? topics.find((t) => t.id === hoveredTopicId) ?? null : null),
    [topics, hoveredTopicId]
  );

  if (topics.length === 0) {
    return null;
  }

  return (
    <div
      className="relative mt-6"
      data-testid="articles-domain-navbar"
      onMouseLeave={() => setHoveredTopicId(null)}
    >
      {/* Chỉ hiển thị các Domain chính (Level-1 Topics) trên thanh ngang */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={buildHref({ q: searchTerm })}
          onMouseEnter={() => setHoveredTopicId(null)}
          className={`inline-flex shrink-0 items-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            !activeTopicId && !activeAspectId && !activeCategoryId && !hasAuthorFilter
              ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
              : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          }`}
        >
          Tất cả
        </Link>

        {topics.map((topic) => {
          const isSelected = activeParentTopicId === topic.id;
          const isHovered = hoveredTopicId === topic.id;
          const totalInTopic = topic.aspects.reduce(
            (sum, a) => sum + a.categories.reduce((cSum, c) => cSum + c.articleCount, 0),
            0
          );

          return (
            <div
              key={topic.id}
              onMouseEnter={() => setHoveredTopicId(topic.id)}
              className="relative"
            >
              <Link
                href={buildHref({ q: searchTerm, topicId: topic.id })}
                data-testid={`domain-pill-${topic.slug}`}
                onFocus={() => setHoveredTopicId(topic.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  isSelected
                    ? "bg-[var(--accent-primary)] font-semibold text-[var(--accent-on-primary)]"
                    : isHovered
                      ? "border border-[var(--accent-primary)]/60 bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{shortenTopicTitle(topic.title)}</span>
                <span className="font-mono text-[11px] opacity-75">{totalInTopic}</span>
                {topic.aspects.length > 0 ? (
                  <ChevronDown
                    className={`h-3 w-3 opacity-75 transition-transform ${
                      isHovered ? "rotate-180" : ""
                    }`}
                  />
                ) : null}
              </Link>
            </div>
          );
        })}
      </div>

      {/* Mega-dropdown nhánh con (Aspects → Categories) khi hover vào Domain chính */}
      {hoveredTopic && hoveredTopic.aspects.length > 0 ? (
        <div
          data-testid="domain-hover-panel"
          className="absolute top-full left-0 z-30 w-full pt-2"
        >
          <div className="max-h-[420px] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-2">
                <FolderTree className="h-4 w-4 text-[var(--accent-primary)]" />
                <div>
                  <p className="font-serif text-base font-bold text-[var(--text-primary)]">
                    {hoveredTopic.title}
                  </p>
                  {hoveredTopic.description ? (
                    <p className="text-xs text-[var(--text-muted)]">{hoveredTopic.description}</p>
                  ) : null}
                </div>
              </div>

              <Link
                href={buildHref({ q: searchTerm, topicId: hoveredTopic.id })}
                onClick={() => setHoveredTopicId(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:opacity-90"
              >
                Xem toàn bộ chủ đề này
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {hoveredTopic.aspects.map((aspect) => {
                const isAspectSelected = activeAspectId === aspect.id;
                const aspectCount = aspect.categories.reduce((s, c) => s + c.articleCount, 0);

                return (
                  <div
                    key={aspect.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5"
                  >
                    <Link
                      href={buildHref({ q: searchTerm, aspectId: aspect.id })}
                      onClick={() => setHoveredTopicId(null)}
                      className={`flex items-center justify-between gap-2 text-xs font-bold transition-colors ${
                        isAspectSelected
                          ? "text-[var(--accent-primary)]"
                          : "text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                        <span>{aspect.title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                        {aspectCount}
                      </span>
                    </Link>

                    {aspect.categories.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {aspect.categories.map((cat) => {
                          const isCatSelected = activeCategoryId === cat.id;
                          return (
                            <Link
                              key={cat.id}
                              href={buildHref({ q: searchTerm, categoryId: cat.id })}
                              onClick={() => setHoveredTopicId(null)}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                                isCatSelected
                                  ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                                  : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                              }`}
                            >
                              <span>{cat.title}</span>
                              <span className="font-mono text-[10px] opacity-75">
                                {cat.articleCount}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
