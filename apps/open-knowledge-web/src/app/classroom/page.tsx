"use client";

import {
  EcosystemApiError,
  SessionStatus,
  type ClassroomSessionResponseDto
} from "@ecosystem/contracts";
import { ArrowRight, Clock, KeyRound, Link2, Lock, PlusCircle, Radio, ShieldAlert, Users } from "lucide-react";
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

export default function ClassroomLobbyPage() {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useAuth();

  const [sessions, setSessions] = useState<ClassroomSessionResponseDto[]>([]);
  const [roomInput, setRoomInput] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newRoomCode, setNewRoomCode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [articleUrl, setArticleUrl] = useState("");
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
        roomPasscode: newPasscode.trim() || null,
        articleUrl: articleUrl.trim() || null,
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
            Mọi thành viên đều có thể mở lớp có thời hạn kèm mã phòng &amp; mật khẩu; phòng tự đóng khi hết giờ hoặc không còn người học.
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
                              {s.hasPassword ? (
                                <span
                                  title="Phòng có mật khẩu"
                                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                                >
                                  <Lock className="h-3 w-3" />
                                  Mật khẩu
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
                <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[var(--text-primary)]">
                  <PlusCircle className="h-4 w-4 text-[var(--accent-primary)]" />
                  Mở phòng học trực tuyến mới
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
                      <KeyRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Mật khẩu phòng
                    </label>
                    <input
                      type="text"
                      value={newPasscode}
                      onChange={(e) => setNewPasscode(e.target.value)}
                      placeholder="Tự sinh 6 ký tự nếu trống"
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                    <Link2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    URL bài viết gắn kèm (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={articleUrl}
                    onChange={(e) => setArticleUrl(e.target.value)}
                    placeholder="http://.../articles/kien-truc-signalr-... hoặc /articles/slug"
                    className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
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
                    <option value={30}>30 phút (tự đóng khi hết giờ / trống 15p)</option>
                    <option value={60}>60 phút (mặc định)</option>
                    <option value={90}>90 phút</option>
                    <option value={120}>120 phút (2 giờ)</option>
                    <option value={180}>180 phút (3 giờ)</option>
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
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
