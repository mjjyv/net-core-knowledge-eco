"use client";

import {
  ArticleStatus,
  EcosystemApiError,
  type TopicOverviewDto
} from "@ecosystem/contracts";
import { parseMarkdownBlocks } from "@ecosystem/rich-content";
import { AlertTriangle, CheckCircle2, RefreshCw, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { TipTapMarkdownEditor } from "@/components/studio/TipTapMarkdownEditor";
import { webApiClient } from "@/lib/client-api";

export interface ArticleEditorFormProps {
  mode: "create" | "edit";
  articleId?: string;
}

export function ArticleEditorForm({ mode, articleId }: ArticleEditorFormProps) {
  const router = useRouter();

  const [topics, setTopics] = useState<TopicOverviewDto[]>([]);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [summary, setSummary] = useState("");
  const [status, setStatus] = useState<ArticleStatus>(ArticleStatus.Published);
  const [tagsInput, setTagsInput] = useState("");
  const [markdownContent, setMarkdownContent] = useState(
    "# Tiêu đề bài viết\n\nBắt đầu nội dung tri thức tại đây..."
  );
  const [concurrencyToken, setConcurrencyToken] = useState<string | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict409, setIsConflict409] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadingInitial(true);
    setErrorMessage(null);
    setIsConflict409(false);

    try {
      const overview = await webApiClient.taxonomy.getOverview();
      setTopics(overview);

      if (mode === "edit" && articleId) {
        const detail = await webApiClient.articles.getById(articleId);
        setTitle(detail.title);
        setSlug(detail.slug);
        setCategoryId(detail.categoryId);
        setSummary(detail.summary ?? "");
        setStatus(detail.status);
        setTagsInput(detail.tags.join(", "));
        setMarkdownContent(detail.markdownContent);
        setConcurrencyToken(detail.concurrencyToken);
      } else {
        const firstCategory = overview[0]?.aspects[0]?.categories[0];
        if (firstCategory && !categoryId) {
          setCategoryId(firstCategory.id);
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể tải dữ liệu biểu mẫu bài viết."
      );
    } finally {
      setLoadingInitial(false);
    }
  }, [mode, articleId, categoryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setIsConflict409(false);
    setSavedSlug(null);

    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    try {
      if (mode === "create") {
        const created = await webApiClient.articles.create({
          categoryId,
          title: title.trim(),
          slug: slug.trim() || null,
          summary: summary.trim(),
          markdownContent,
          status,
          tags: parsedTags
        });
        router.push(`/studio/articles/${created.id}/edit`);
      } else if (articleId) {
        const updated = await webApiClient.articles.update(articleId, {
          categoryId,
          title: title.trim(),
          slug: slug.trim() || null,
          summary: summary.trim(),
          markdownContent,
          status,
          tags: parsedTags,
          concurrencyToken
        });
        setConcurrencyToken(updated.concurrencyToken);
        setSlug(updated.slug);
        setSavedSlug(updated.slug);
      }
    } catch (err) {
      if (err instanceof EcosystemApiError) {
        if (err.statusCode === 409) {
          setIsConflict409(true);
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Lưu bài viết thất bại.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loadingInitial) {
    return (
      <div className="h-64 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
    );
  }

  const blockCount = parseMarkdownBlocks(markdownContent).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {isConflict409 ? (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="font-bold">Phát hiện xung đột phiên bản (409 Conflict)</p>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 font-semibold text-white hover:bg-amber-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tải lại bản mới nhất
          </button>
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
        >
          {errorMessage}
        </div>
      ) : null}

      {savedSlug ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300/70 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            Đã lưu thay đổi bài viết thành công.
          </span>
          <Link href={`/articles/${savedSlug}`} className="font-bold underline">
            Xem bài viết →
          </Link>
        </div>
      ) : null}

      <div className="grid gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="art-title" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
            Tiêu đề bài viết
          </label>
          <input
            id="art-title"
            type="text"
            required
            minLength={5}
            maxLength={250}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="art-category" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
            Chuyên mục
          </label>
          <select
            id="art-category"
            required
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            {topics.map((topic) =>
              topic.aspects.map((aspect) => (
                <optgroup key={aspect.id} label={`${topic.title} › ${aspect.title}`}>
                  {aspect.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title}
                    </option>
                  ))}
                </optgroup>
              ))
            )}
          </select>
        </div>

        <div>
          <label htmlFor="art-status" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
            Trạng thái
          </label>
          <select
            id="art-status"
            value={status}
            onChange={(e) => setStatus(Number(e.target.value) as ArticleStatus)}
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value={ArticleStatus.Draft}>Bản nháp (Draft)</option>
            <option value={ArticleStatus.Published}>Công khai (Published)</option>
            <option value={ArticleStatus.Archived}>Lưu trữ (Archived)</option>
          </select>
        </div>

        <div>
          <label htmlFor="art-slug" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
            Đường dẫn URL (tùy chọn)
          </label>
          <input
            id="art-slug"
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="tu-dong-tao-tu-tieu-de"
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="art-tags" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
            Thẻ từ khóa (phân cách dấu phẩy)
          </label>
          <input
            id="art-tags"
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="dotnet8, architecture, nextjs"
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="art-summary" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
            Tóm tắt ngắn
          </label>
          <input
            id="art-summary"
            type="text"
            maxLength={1000}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Mô tả ngắn hiển thị ở trang danh sách bài viết..."
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>
      </div>

      <TipTapMarkdownEditor value={markdownContent} onChange={setMarkdownContent} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
          <span>
            Số khối nội dung: <strong className="text-[var(--text-primary)]">{blockCount}</strong>
          </span>
          {concurrencyToken ? (
            <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px]">
              Phiên bản: {concurrencyToken.slice(0, 8)}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {mode === "edit" && slug ? (
            <Link
              href={`/articles/${slug}`}
              className="inline-flex min-h-10 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Xem trang đọc
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Đang lưu..." : mode === "create" ? "Xuất bản bài viết" : "Lưu thay đổi"}
          </button>
        </div>
      </div>
    </form>
  );
}
