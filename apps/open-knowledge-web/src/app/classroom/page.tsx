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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
          <Radio className="h-4 w-4" />
          Realtime Classroom &amp; CRDT Co-Editing · Phase 22
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Phòng Học Tương Tác &amp; Cộng Tác Thời Gian Thực
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Kết nối SignalR MessagePack, con trỏ LERP 60fps, bóng chat nổi 8s, Spotlight Mode và Yjs CRDT.
        </p>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : !isAuthenticated ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
          <ShieldAlert className="mx-auto h-9 w-9 text-amber-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Yêu cầu đăng nhập để vào phòng học</h2>
          <p className="mt-1 text-sm text-slate-600">
            SignalR Hubs (<code className="rounded bg-amber-100 px-1 font-mono text-xs">/hubs/classroom</code> &amp;{" "}
            <code className="rounded bg-amber-100 px-1 font-mono text-xs">/hubs/collaboration</code>) yêu cầu JWT Access Token.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Đăng nhập ngay
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <form
              onSubmit={handleJoinByCode}
              className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <input
                type="text"
                required
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Nhập mã phòng (ví dụ: NET801)..."
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Vào phòng
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {errorMessage ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {errorMessage}
              </div>
            ) : null}

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">Phòng học đang mở</h2>
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-500">Hiện chưa có phòng học nào đang hoạt động.</p>
              ) : (
                <div className="space-y-2.5">
                  {sessions.map((s) => (
                    <Link
                      key={s.id}
                      href={`/classroom/${encodeURIComponent(s.roomCode)}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-xs font-bold text-indigo-800">
                            {s.roomCode}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{s.title}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">Giảng viên: {s.hostName}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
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
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
              >
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <PlusCircle className="h-4 w-4 text-emerald-600" />
                  Tạo phòng học trực tuyến mới
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tiêu đề buổi học
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Thảo luận Kiến trúc SignalR..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mã phòng (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={newRoomCode}
                    onChange={(e) => setNewRoomCode(e.target.value)}
                    placeholder="NET802 (để trống để tự sinh)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Bài viết gắn kèm
                  </label>
                  <select
                    value={selectedArticleId}
                    onChange={(e) => setSelectedArticleId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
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
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {creating ? "Đang mở phòng..." : "Mở phòng & Tham gia"}
                </button>
              </form>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
                Chọn phòng học từ danh sách hoặc nhập mã phòng để tham gia cùng giảng viên.
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
