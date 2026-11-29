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
        err instanceof EcosystemApiError ? err.message : "Thao tác quản trị Taxonomy thất bại."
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
      title="Quản Trị Cây Tri Thức 3 Tầng (Host)"
      subtitle="Tạo và quản lý Chủ đề (Topic), Khía cạnh (Aspect) và Chuyên mục (Category)."
    >
      {!isHost ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
          <ShieldAlert className="mx-auto mb-2 h-7 w-7" />
          Chức năng quản trị Taxonomy chỉ dành cho vai trò <strong>Host</strong>.
        </div>
      ) : (
        <div className="space-y-6">
          {errorMessage ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {errorMessage}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-3">
            {/* Create Topic */}
            <form
              onSubmit={handleCreateTopic}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <FolderPlus className="h-4 w-4 text-indigo-600" />
                1. Thêm Chủ đề (Topic)
              </h2>
              <input
                type="text"
                required
                minLength={3}
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Tên Topic mới..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                value={topicDesc}
                onChange={(e) => setTopicDesc(e.target.value)}
                placeholder="Mô tả ngắn (tùy chọn)..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                Tạo Topic
              </button>
            </form>

            {/* Create Aspect */}
            <form
              onSubmit={handleCreateAspect}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <FolderPlus className="h-4 w-4 text-emerald-600" />
                2. Thêm Khía cạnh (Aspect)
              </h2>
              <select
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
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
                placeholder="Tên Aspect mới..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={busy || !selectedTopicId}
                className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Tạo Aspect
              </button>
            </form>

            {/* Create Category */}
            <form
              onSubmit={handleCreateCategory}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <FolderPlus className="h-4 w-4 text-amber-600" />
                3. Thêm Chuyên mục (Category)
              </h2>
              <select
                value={selectedAspectId}
                onChange={(e) => setSelectedAspectId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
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
                placeholder="Tên Category mới..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={busy || !selectedAspectId}
                className="w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Tạo Category
              </button>
            </form>
          </div>

          {/* Live Hierarchy with Delete buttons */}
          <div className="space-y-4">
            {topics.map((topic) => (
              <section key={topic.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{topic.title}</h3>
                    <span className="font-mono text-[11px] text-slate-400">{topic.slug}</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(() => webApiClient.taxonomy.deleteTopic(topic.id))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa Topic
                  </button>
                </div>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {topic.aspects.map((aspect) => (
                    <div key={aspect.id} className="rounded-xl bg-slate-50 p-3.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>{aspect.title}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(() => webApiClient.taxonomy.deleteAspect(aspect.id))
                          }
                          className="text-rose-600 hover:underline"
                        >
                          Xóa Aspect
                        </button>
                      </div>
                      <ul className="mt-2 space-y-1">
                        {aspect.categories.map((cat) => (
                          <li
                            key={cat.id}
                            className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5"
                          >
                            <span>
                              {cat.title}{" "}
                              <span className="font-mono text-[10px] text-slate-400">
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
                              className="text-[11px] text-rose-600 hover:underline"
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
