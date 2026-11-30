"use client";

import {
  ArticleStatus,
  EcosystemApiError,
  type ArticleResponseDto,
  type ClassroomSessionResponseDto
} from "@ecosystem/contracts";
import { ArrowRight, PlusCircle, Radio, ShieldAlert, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";

export default function ClassroomLobbyPage() {
  const router = useRouter();
  const { isLoading, isAuthenticated, hasRole } = useAuth();
  const canCreate = isAuthenticated && hasRole("Host", "Presenter");

  const [sessions, setSessions] = useState<ClassroomSessionResponseDto[]>([]);
  const [articles, setArticles] = useState<ArticleResponseDto[]>([]);
  const [roomInput, setRoomInput] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newRoomCode, setNewRoomCode] = useState("");
  const [selectedArticleId, setSelectedArticleId] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadLobby = useCallback(async () => {
    if (!isAuthenticated) return;
    setErrorMessage(null);
    try {
      const [activeList, pagedArticles] = await Promise.all([
        webApiClient.sessions.listActive(),
        webApiClient.articles.getPaged({ pageNumber: 1, pageSize: 20, status: ArticleStatus.Published })
      ]);
      setSessions(activeList);
      setArticles(pagedArticles.items);
      if (pagedArticles.items[0] && !selectedArticleId) {
        setSelectedArticleId(pagedArticles.items[0].id);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể tải danh sách phòng học."
      );
    }
  }, [isAuthenticated, selectedArticleId]);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void loadLobby();
    }
  }, [isLoading, isAuthenticated, loadLobby]);

  function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    const code = roomInput.trim();
    if (code) {
      router.push(`/classroom/${encodeURIComponent(code)}`);
    }
  }

  async function handleCreateSession(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setErrorMessage(null);

    try {
      const created = await webApiClient.sessions.create({
        title: newTitle.trim(),
        roomCode: newRoomCode.trim() || null,
        articleId: selectedArticleId || null,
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
            Đồng bộ bài giảng trực tiếp, con trỏ cộng tác, thảo luận nhóm và ghi chú cùng lúc.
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
                  Vào phòng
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
                    {sessions.map((s) => (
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
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {s.title}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            Giảng viên: {s.hostName}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
                          <Users className="h-4 w-4" />
                          {s.participantCount}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <aside className="lg:col-span-5">
              {canCreate ? (
                <form
                  onSubmit={(e) => void handleCreateSession(e)}
                  className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                >
                  <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]">
                    <PlusCircle className="h-4 w-4 text-[var(--accent-primary)]" />
                    Tạo phòng học trực tuyến mới
                  </h2>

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

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                      Mã phòng (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={newRoomCode}
                      onChange={(e) => setNewRoomCode(e.target.value)}
                      placeholder="NET802 (để trống để tự sinh)"
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                      Bài viết gắn kèm
                    </label>
                    <select
                      value={selectedArticleId}
                      onChange={(e) => setSelectedArticleId(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      <option value="">(Không gắn bài viết)</option>
                      {articles.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[var(--accent-primary)] text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                  >
                    {creating ? "Đang mở phòng..." : "Mở phòng & Tham gia"}
                  </button>
                </form>
              ) : (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Chọn phòng học từ danh sách bên cạnh hoặc nhập mã phòng để tham gia cùng giảng viên.
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
