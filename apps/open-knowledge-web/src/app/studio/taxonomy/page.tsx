"use client";

import { EcosystemApiError, type TopicOverviewDto } from "@ecosystem/contracts";
import { FolderPlus, ShieldAlert, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { StudioShell } from "@/components/studio/StudioShell";
import { webApiClient } from "@/lib/client-api";

export default function StudioTaxonomyAdminPage() {
  const { hasRole } = useAuth();
  const isHost = hasRole("Host");

  const [topics, setTopics] = useState<TopicOverviewDto[]>([]);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicDesc, setTopicDesc] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [aspectTitle, setAspectTitle] = useState("");
  const [selectedAspectId, setSelectedAspectId] = useState("");
  const [categoryTitle, setCategoryTitle] = useState("");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshTree = useCallback(async () => {
    try {
      const overview = await webApiClient.taxonomy.getOverview();
      setTopics(overview);
      if (!selectedTopicId && overview[0]) {
        setSelectedTopicId(overview[0].id);
      }
      if (!selectedAspectId && overview[0]?.aspects[0]) {
        setSelectedAspectId(overview[0].aspects[0].id);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể tải Cây Tri Thức."
      );
    }
  }, [selectedTopicId, selectedAspectId]);

  useEffect(() => {
    void refreshTree();
  }, [refreshTree]);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setErrorMessage(null);
    try {
      await action();
      await refreshTree();
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Thao tác quản trị Cây Tri Thức thất bại."
      );
    } finally {
      setBusy(false);
    }
  }

  function handleCreateTopic(e: FormEvent) {
    e.preventDefault();
    void runAction(async () => {
      await webApiClient.taxonomy.createTopic({
        title: topicTitle.trim(),
        description: topicDesc.trim() || null
      });
      setTopicTitle("");
      setTopicDesc("");
    });
  }

  function handleCreateAspect(e: FormEvent) {
    e.preventDefault();
    if (!selectedTopicId) return;
    void runAction(async () => {
      await webApiClient.taxonomy.createAspect(selectedTopicId, {
        title: aspectTitle.trim()
      });
      setAspectTitle("");
    });
  }

  function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!selectedAspectId) return;
    void runAction(async () => {
      await webApiClient.taxonomy.createCategory(selectedAspectId, {
        title: categoryTitle.trim()
      });
      setCategoryTitle("");
    });
  }

  return (
    <StudioShell
      title="Quản Trị Cây Tri Thức"
      subtitle="Tạo và sắp xếp Chủ đề (Topic), Khía cạnh (Aspect) và Chuyên mục (Category)."
    >
      {!isHost ? (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-6 text-center text-sm text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mx-auto mb-2 h-7 w-7" />
          Chức năng quản trị Cây Tri Thức chỉ dành cho vai trò <strong>Host</strong>.
        </div>
      ) : (
        <div className="space-y-6">
          {errorMessage ? (
            <div className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {errorMessage}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-3">
            <form
              onSubmit={handleCreateTopic}
              className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            >
              <h2 className="flex items-center gap-1.5 font-serif text-base font-bold text-[var(--text-primary)]">
                <FolderPlus className="h-4 w-4 text-[var(--accent-primary)]" />
                1. Thêm Chủ đề
              </h2>
              <input
                type="text"
                required
                minLength={3}
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Tên Chủ đề mới..."
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <input
                type="text"
                value={topicDesc}
                onChange={(e) => setTopicDesc(e.target.value)}
                placeholder="Mô tả ngắn (tùy chọn)..."
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="h-10 w-full rounded-lg bg-[var(--accent-primary)] text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                Tạo Chủ đề
              </button>
            </form>

            <form
              onSubmit={handleCreateAspect}
              className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            >
              <h2 className="flex items-center gap-1.5 font-serif text-base font-bold text-[var(--text-primary)]">
                <FolderPlus className="h-4 w-4 text-[var(--accent-primary)]" />
                2. Thêm Khía cạnh
              </h2>
              <select
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                minLength={3}
                value={aspectTitle}
                onChange={(e) => setAspectTitle(e.target.value)}
                placeholder="Tên Khía cạnh mới..."
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !selectedTopicId}
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-60"
              >
                Tạo Khía cạnh
              </button>
            </form>

            <form
              onSubmit={handleCreateCategory}
              className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            >
              <h2 className="flex items-center gap-1.5 font-serif text-base font-bold text-[var(--text-primary)]">
                <FolderPlus className="h-4 w-4 text-[var(--accent-primary)]" />
                3. Thêm Chuyên mục
              </h2>
              <select
                value={selectedAspectId}
                onChange={(e) => setSelectedAspectId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                {topics.map((t) =>
                  t.aspects.map((a) => (
                    <option key={a.id} value={a.id}>
                      {t.title} › {a.title}
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                required
                minLength={3}
                value={categoryTitle}
                onChange={(e) => setCategoryTitle(e.target.value)}
                placeholder="Tên Chuyên mục mới..."
                className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !selectedAspectId}
                className="h-10 w-full rounded-lg bg-[var(--text-primary)] text-xs font-semibold text-[var(--bg-surface)] hover:opacity-90 disabled:opacity-60"
              >
                Tạo Chuyên mục
              </button>
            </form>
          </div>

          <div className="space-y-4">
            {topics.map((topic) => (
              <section
                key={topic.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <h3 className="font-serif text-base font-bold text-[var(--text-primary)]">
                      {topic.title}
                    </h3>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {topic.slug}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(() => webApiClient.taxonomy.deleteTopic(topic.id))
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-rose-300/70 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa Chủ đề
                  </button>
                </div>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {topic.aspects.map((aspect) => (
                    <div
                      key={aspect.id}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                        <span>{aspect.title}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(() => webApiClient.taxonomy.deleteAspect(aspect.id))
                          }
                          className="text-rose-600 hover:underline dark:text-rose-400"
                        >
                          Xóa Khía cạnh
                        </button>
                      </div>
                      <ul className="mt-2.5 divide-y divide-[var(--border-hairline)]">
                        {aspect.categories.map((cat) => (
                          <li key={cat.id} className="flex items-center justify-between py-1.5">
                            <span className="text-[var(--text-primary)]">
                              {cat.title}{" "}
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                ({cat.articleCount})
                              </span>
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(() =>
                                  webApiClient.taxonomy.deleteCategory(cat.id)
                                )
                              }
                              className="text-[11px] text-rose-600 hover:underline dark:text-rose-400"
                            >
                              Xóa
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </StudioShell>
  );
}
