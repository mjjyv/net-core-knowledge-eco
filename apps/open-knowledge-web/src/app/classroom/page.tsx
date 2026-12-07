"use client";

import {
  EcosystemApiError,
  SessionStatus,
  type ArticleResponseDto,
  type ClassroomSessionResponseDto
} from "@ecosystem/contracts";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Link2,
  Plus,
  PlusCircle,
  Radio,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";

function formatRemainingMinutes(expiresAtUtc?: string | null): string | null {
  if (!expiresAtUtc) return null;
  const diffMs = new Date(expiresAtUtc).getTime() - Date.now();
  if (diffMs <= 0) return "Sắp đóng";
  const mins = Math.ceil(diffMs / 60000);
  return `Còn ${mins} phút`;
}

interface SelectedArticleChip {
  id: string;
  title: string;
  slug: string;
}

export default function ClassroomLobbyPage() {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useAuth();

  const [sessions, setSessions] = useState<ClassroomSessionResponseDto[]>([]);
  const [roomInput, setRoomInput] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newRoomCode, setNewRoomCode] = useState("");
  const [articleUrlInput, setArticleUrlInput] = useState("");
  const [queuedUrls, setQueuedUrls] = useState<string[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<SelectedArticleChip[]>([]);
  const [articleSearch, setArticleSearch] = useState("");
  const [articleCatalog, setArticleCatalog] = useState<ArticleResponseDto[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadLobby = useCallback(async () => {
    if (!isAuthenticated) return;
    setErrorMessage(null);
    try {
      const allSessions = await webApiClient.sessions.listActive();
      setSessions(allSessions.filter((s) => s.status === SessionStatus.Active));
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể tải danh sách phòng học."
      );
    }
  }, [isAuthenticated]);

  const loadArticleCatalog = useCallback(async (search: string) => {
    setLoadingArticles(true);
    try {
      const paged = await webApiClient.articles.getPaged({
        searchTerm: search.trim() || undefined,
        pageNumber: 1,
        pageSize: 12,
        sortBy: "createdAt",
        isDescending: true
      });
      setArticleCatalog(paged.items);
    } catch {
      /* ignore transient search error */
    } finally {
      setLoadingArticles(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void loadLobby();
    }
  }, [isLoading, isAuthenticated, loadLobby]);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const timer = window.setTimeout(() => {
        void loadArticleCatalog(articleSearch);
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [isLoading, isAuthenticated, articleSearch, loadArticleCatalog]);

  function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    const code = roomInput.trim();
    if (code) {
      router.push(`/classroom/${encodeURIComponent(code)}`);
    }
  }

  function toggleCatalogArticle(article: ArticleResponseDto) {
    setSelectedArticles((prev) => {
      const exists = prev.some((item) => item.id === article.id);
      if (exists) {
        return prev.filter((item) => item.id !== article.id);
      }
      return [...prev, { id: article.id, title: article.title, slug: article.slug }];
    });
  }

  function handleAddQueuedUrl() {
    const trimmed = articleUrlInput.trim();
    if (!trimmed) return;
    if (!queuedUrls.includes(trimmed)) {
      setQueuedUrls((prev) => [...prev, trimmed]);
    }
    setArticleUrlInput("");
  }

  function removeQueuedUrl(url: string) {
    setQueuedUrls((prev) => prev.filter((item) => item !== url));
  }

  async function handleCreateSession(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setErrorMessage(null);

    const finalUrls = [...queuedUrls];
    if (articleUrlInput.trim() && !finalUrls.includes(articleUrlInput.trim())) {
      finalUrls.push(articleUrlInput.trim());
    }

    try {
      const created = await webApiClient.sessions.create({
        title: newTitle.trim(),
        roomCode: newRoomCode.trim() || null,
        articleIds: selectedArticles.length > 0 ? selectedArticles.map((a) => a.id) : null,
        articleUrls: finalUrls.length > 0 ? finalUrls : null,
        durationMinutes,
        startImmediately: true
      });
      router.push(`/classroom/${encodeURIComponent(created.roomCode)}`);
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể khởi tạo phòng học mới."
      );
      setCreating(false);
    }
  }

  return (
    <div className="min-h-full bg-[var(--bg-canvas)]">
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            <Radio className="h-3.5 w-3.5" />
            Học tập trực tuyến
          </span>
          <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Phòng Học Tương Tác &amp; Cộng Tác
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)] sm:text-base">
            Mở phòng học chọn sẵn nhiều bài viết để chuyển nhanh, xét duyệt thành viên vào phòng trực tiếp bởi chủ phòng và tự động đóng khi hết giờ.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        ) : !isAuthenticated ? (
          <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-8 text-center dark:border-amber-700/60 dark:bg-amber-950/40">
            <ShieldAlert className="mx-auto h-9 w-9 text-amber-600 dark:text-amber-400" />
            <h2 className="mt-3 font-serif text-xl font-bold text-[var(--text-primary)]">
              Yêu cầu đăng nhập để vào phòng học
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Hãy đăng nhập tài khoản thành viên để kết nối phòng học trực tuyến hoặc tạo buổi học mới.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <form
                onSubmit={handleJoinByCode}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
              >
                <input
                  type="text"
                  required
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="Nhập mã phòng (ví dụ: NET801)..."
                  className="h-11 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
                >
                  Xin vào phòng
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {errorMessage ? (
                <div className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                  {errorMessage}
                </div>
              ) : null}

              <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <h2 className="font-serif text-lg font-bold text-[var(--text-primary)]">
                  Phòng học đang mở
                </h2>
                {sessions.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    Hiện chưa có phòng học nào đang hoạt động.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-[var(--border-hairline)]">
                    {sessions.map((s) => {
                      const remaining = formatRemainingMinutes(s.expiresAtUtc);
                      return (
                        <Link
                          key={s.id}
                          href={`/classroom/${encodeURIComponent(s.roomCode)}`}
                          className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:bg-[var(--bg-subtle)]/70 first:pt-1 last:pb-1"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--accent-primary)]">
                                {s.roomCode}
                              </span>
                              <span
                                title="Chủ phòng xác nhận duyệt vào phòng"
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                              >
                                <UserCheck className="h-3 w-3 text-[var(--accent-primary)]" />
                                Chủ phòng duyệt
                              </span>
                              {(s.articleCount ?? 0) > 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                                  <BookOpen className="h-3 w-3" />
                                  {s.articleCount} bài
                                </span>
                              ) : null}
                              <span className="text-sm font-semibold text-[var(--text-primary)]">
                                {s.title}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                              <span>Chủ phòng: {s.hostName}</span>
                              {remaining ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {remaining}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <span
                            title="Số người đang học trực tuyến"
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                          >
                            <Users className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                            <span>{s.activeParticipantCount ?? 0} đang học</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            <aside className="lg:col-span-5">
              <form
                onSubmit={(e) => void handleCreateSession(e)}
                data-testid="create-classroom-form"
                className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]">
                    <PlusCircle className="h-4 w-4 text-[var(--accent-primary)]" />
                    Mở phòng học trực tuyến mới
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    <UserCheck className="h-3 w-3" />
                    Duyệt vào phòng
                  </span>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                    Tiêu đề buổi học
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Thảo luận Kiến trúc SignalR..."
                    className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                      Mã phòng (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={newRoomCode}
                      onChange={(e) => setNewRoomCode(e.target.value)}
                      placeholder="Tự sinh nếu trống"
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                      <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Thời hạn mở phòng
                    </label>
                    <select
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value={30}>30 phút</option>
                      <option value={60}>60 phút (mặc định)</option>
                      <option value={90}>90 phút</option>
                      <option value={120}>120 phút (2 giờ)</option>
                      <option value={180}>180 phút (3 giờ)</option>
                    </select>
                  </div>
                </div>

                {/* Multi-Article Picker */}
                <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Chọn nhiều bài viết vào lớp ({selectedArticles.length + queuedUrls.length})
                    </label>
                  </div>

                  {/* Selected chips */}
                  {selectedArticles.length > 0 || queuedUrls.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5" data-testid="selected-classroom-articles">
                      {selectedArticles.map((art, idx) => (
                        <span
                          key={art.id}
                          className="inline-flex max-w-full items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)]"
                        >
                          <span className="font-mono text-[10px] opacity-75">{idx + 1}.</span>
                          <span className="max-w-[180px] truncate">{art.title}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedArticles((prev) => prev.filter((item) => item.id !== art.id))
                            }
                            className="rounded-full p-0.5 hover:bg-[var(--bg-surface)]"
                            title="Bỏ chọn"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      {queuedUrls.map((url, idx) => (
                        <span
                          key={url}
                          className="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                        >
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {selectedArticles.length + idx + 1}.
                          </span>
                          <span className="max-w-[170px] truncate font-mono">{url}</span>
                          <button
                            type="button"
                            onClick={() => removeQueuedUrl(url)}
                            className="rounded-full p-0.5 hover:bg-[var(--bg-subtle)]"
                            title="Xóa URL"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {/* Search articles catalog to pick multiple */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="search"
                      value={articleSearch}
                      onChange={(e) => setArticleSearch(e.target.value)}
                      placeholder="Tìm bài viết trong thư viện để tích chọn..."
                      data-testid="classroom-article-picker-search"
                      className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="max-h-40 space-y-1 overflow-y-auto pr-1" data-testid="classroom-article-picker-list">
                    {loadingArticles && articleCatalog.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-[var(--text-muted)]">
                        Đang tải bài viết...
                      </p>
                    ) : articleCatalog.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-[var(--text-muted)]">
                        Không tìm thấy bài viết phù hợp.
                      </p>
                    ) : (
                      articleCatalog.map((art) => {
                        const checked = selectedArticles.some((item) => item.id === art.id);
                        return (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => toggleCatalogArticle(art)}
                            data-testid="classroom-article-picker-item"
                            className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                              checked
                                ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                                : "border-transparent bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-hairline)]"
                            }`}
                          >
                            <span className="line-clamp-1 flex-1">{art.title}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                                  : "border-[var(--border-hairline)]"
                              }`}
                            >
                              {checked ? <Check className="h-3 w-3" /> : null}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Or paste URL/slug */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        value={articleUrlInput}
                        onChange={(e) => setArticleUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddQueuedUrl();
                          }
                        }}
                        placeholder="Hoặc dán URL /articles/slug..."
                        className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pr-2.5 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddQueuedUrl}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Thêm URL
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[var(--accent-primary)] text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                >
                  {creating ? "Đang mở phòng..." : "Mở phòng & Tham gia"}
                </button>
              </form>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
