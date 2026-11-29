"use client";

import {
  ArticleStatus,
  EcosystemApiError,
  IngestionTaskState,
  type TopicOverviewDto,
  type YouTubeIngestionTaskStatusDto
} from "@ecosystem/contracts";
import { CheckCircle2, Clock, Loader2, Send, XCircle, Youtube } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { StudioShell } from "@/components/studio/StudioShell";
import { webApiClient } from "@/lib/client-api";

export default function YouTubeIngestionQueuePage() {
  const [topics, setTopics] = useState<TopicOverviewDto[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [languageCode, setLanguageCode] = useState("vi");
  const [status, setStatus] = useState<ArticleStatus>(ArticleStatus.Draft);
  const [intervalSec, setIntervalSec] = useState(60);
  const [tagsInput, setTagsInput] = useState("youtube, notes");
  const [rawSubtitleContent, setRawSubtitleContent] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tasks, setTasks] = useState<YouTubeIngestionTaskStatusDto[]>([]);

  useEffect(() => {
    void webApiClient.taxonomy
      .getOverview()
      .then((overview) => {
        setTopics(overview);
        const firstCat = overview[0]?.aspects[0]?.categories[0];
        if (firstCat) {
          setCategoryId(firstCat.id);
        }
      })
      .catch(() => {
        /* ignore overview error when unauthenticated */
      });
  }, []);

  useEffect(() => {
    const activeTasks = tasks.filter(
      (t) =>
        t.status === IngestionTaskState.Queued || t.status === IngestionTaskState.Processing
    );
    if (activeTasks.length === 0) {
      return;
    }

    const timer = window.setInterval(() => {
      void Promise.all(
        activeTasks.map(async (task) => {
          try {
            return await webApiClient.ingestion.getTaskStatus(task.taskId);
          } catch {
            return task;
          }
        })
      ).then((updatedList) => {
        setTasks((prev) =>
          prev.map((item) => updatedList.find((u) => u.taskId === item.taskId) ?? item)
        );
      });
    }, 1500);

    return () => window.clearInterval(timer);
  }, [tasks]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    try {
      const accepted = await webApiClient.ingestion.enqueueYouTube({
        videoUrl: videoUrl.trim(),
        categoryId,
        title: title.trim() || null,
        languageCode: languageCode.trim() || "vi",
        status,
        timestampIntervalSeconds: intervalSec,
        tags: parsedTags,
        rawSubtitleContent: rawSubtitleContent.trim() || null
      });

      const initialStatus: YouTubeIngestionTaskStatusDto = {
        taskId: accepted.taskId,
        videoId: accepted.videoId,
        sourceUrl: videoUrl.trim(),
        categoryId,
        status: accepted.status,
        createdAtUtc: accepted.enqueuedAtUtc
      };

      setTasks((prev) => [initialStatus, ...prev]);
      setVideoUrl("");
      setTitle("");
      setRawSubtitleContent("");
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError
          ? err.message
          : "Không thể đẩy tác vụ YouTube vào hàng đợi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StudioShell
      title="Hàng Đợi Nạp Video YouTube (Channel<T>)"
      subtitle="Đẩy liên kết YouTube vào BackgroundService (202 Accepted) và theo dõi tiến trình tạo bài viết Markdown tự động."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form enqueue */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Youtube className="h-5 w-5 text-rose-600" />
            Gửi yêu cầu trích xuất phụ đề
          </div>

          {errorMessage ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {errorMessage}
            </div>
          ) : null}

          <div>
            <label htmlFor="yt-url" className="mb-1 block text-xs font-semibold text-slate-700">
              URL hoặc Video ID YouTube
            </label>
            <input
              id="yt-url"
              type="text"
              required
              minLength={11}
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="yt-cat" className="mb-1 block text-xs font-semibold text-slate-700">
              Chuyên mục đích (Category)
            </label>
            <select
              id="yt-cat"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
            <label htmlFor="yt-title" className="mb-1 block text-xs font-semibold text-slate-700">
              Tiêu đề tùy chỉnh (tùy chọn)
            </label>
            <input
              id="yt-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Để trống để lấy tiêu đề tự động"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="yt-lang" className="mb-1 block text-xs font-semibold text-slate-700">
                Ngôn ngữ
              </label>
              <input
                id="yt-lang"
                type="text"
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="yt-interval" className="mb-1 block text-xs font-semibold text-slate-700">
                Gom mốc (s)
              </label>
              <input
                id="yt-interval"
                type="number"
                min={15}
                max={600}
                value={intervalSec}
                onChange={(e) => setIntervalSec(Number(e.target.value) || 60)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="yt-status" className="mb-1 block text-xs font-semibold text-slate-700">
                Trạng thái
              </label>
              <select
                id="yt-status"
                value={status}
                onChange={(e) => setStatus(Number(e.target.value) as ArticleStatus)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
              >
                <option value={ArticleStatus.Draft}>Draft</option>
                <option value={ArticleStatus.Published}>Published</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="yt-tags" className="mb-1 block text-xs font-semibold text-slate-700">
              Tags
            </label>
            <input
              id="yt-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="yt-raw" className="mb-1 block text-xs font-semibold text-slate-700">
              Phụ đề thô dự phòng (VTT/SRT/XML - tùy chọn)
            </label>
            <textarea
              id="yt-raw"
              rows={4}
              value={rawSubtitleContent}
              onChange={(e) => setRawSubtitleContent(e.target.value)}
              placeholder="Dán nội dung VTT/SRT/XML nếu video tắt phụ đề công khai..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Đang xếp hàng..." : "Đưa vào hàng đợi (202 Accepted)"}
          </button>
        </form>

        {/* Live Polling Queue */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Tiến trình tác vụ thời gian thực</h2>
            <span className="font-mono text-xs text-slate-400">Polling 1.5s</span>
          </div>

          {tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-500">
              Chưa có tác vụ nào được gửi trong phiên làm việc này.
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <div
                  key={task.taskId}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-800">
                      Video: {task.videoId}
                    </span>

                    {task.status === IngestionTaskState.Queued ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 font-semibold text-slate-700">
                        <Clock className="h-3.5 w-3.5" />
                        Queued
                      </span>
                    ) : task.status === IngestionTaskState.Processing ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 font-semibold text-indigo-800">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Processing
                      </span>
                    ) : task.status === IngestionTaskState.Completed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800">
                        <XCircle className="h-3.5 w-3.5" />
                        Failed
                      </span>
                    )}
                  </div>

                  <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
                    TaskId: {task.taskId}
                  </p>

                  {task.errorMessage ? (
                    <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-rose-700">
                      {task.errorMessage}
                    </p>
                  ) : null}

                  {task.status === IngestionTaskState.Completed && task.articleSlug ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/articles/${task.articleSlug}`}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        Mở bài viết SSR →
                      </Link>
                      {task.articleId ? (
                        <Link
                          href={`/studio/articles/${task.articleId}/edit`}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Chỉnh sửa trong TipTap
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </StudioShell>
  );
}
