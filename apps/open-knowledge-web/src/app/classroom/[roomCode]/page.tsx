"use client";

import {
  EcosystemApiError,
  type ArticleDetailResponseDto,
  type ClassroomSessionDetailResponseDto
} from "@ecosystem/contracts";
import { AlertCircle, ArrowLeft, KeyRound, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { ClassroomRoomClient } from "@/components/realtime/ClassroomRoomClient";
import { webApiClient } from "@/lib/client-api";

export default function ClassroomRoomPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = decodeURIComponent(params?.roomCode ?? "");
  const { isLoading, isAuthenticated } = useAuth();

  const [session, setSession] = useState<ClassroomSessionDetailResponseDto | null>(null);
  const [article, setArticle] = useState<ArticleDetailResponseDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsPasscode, setNeedsPasscode] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [retrying, setRetrying] = useState(false);

  const loadRoom = useCallback(
    async (passcode?: string) => {
      if (!isAuthenticated || !roomCode) {
        return;
      }

      setRetrying(true);
      setErrorMessage(null);
      try {
        await webApiClient.sessions.join(roomCode, passcode);
        const detail = await webApiClient.sessions.getByRoomCode(roomCode);
        let linkedArticle: ArticleDetailResponseDto | null = null;
        if (detail.articleId) {
          linkedArticle = await webApiClient.articles
            .getById(detail.articleId, undefined, false)
            .catch(() => null);
        }
        setNeedsPasscode(false);
        setSession(detail);
        setArticle(linkedArticle);
      } catch (err) {
        if (err instanceof EcosystemApiError && err.statusCode === 403) {
          setNeedsPasscode(true);
          setErrorMessage(passcode ? err.message : null);
        } else {
          setNeedsPasscode(false);
          setErrorMessage(
            err instanceof EcosystemApiError ? err.message : "Không thể tham gia phòng học."
          );
        }
      } finally {
        setRetrying(false);
      }
    },
    [isAuthenticated, roomCode]
  );

  useEffect(() => {
    if (isLoading || !isAuthenticated || !roomCode) {
      return;
    }

    void loadRoom();
  }, [isLoading, isAuthenticated, roomCode, loadRoom]);

  function handlePasscodeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    void loadRoom(passcodeInput.trim());
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-64 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-8 dark:border-amber-700/60 dark:bg-amber-950/40">
          <h1 className="font-serif text-xl font-bold text-[var(--text-primary)]">
            Cần đăng nhập để vào phòng {roomCode}
          </h1>
          <Link
            href="/login"
            className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  if (needsPasscode) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <form
          onSubmit={handlePasscodeSubmit}
          className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            <KeyRound className="h-4 w-4" />
            Phòng học có mật khẩu
          </div>
          <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
            Nhập mật khẩu phòng {roomCode}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Vui lòng nhập mật khẩu do chủ phòng cung cấp để tham gia buổi học.
          </p>

          {errorMessage ? (
            <div className="rounded-lg border border-rose-300/70 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {errorMessage}
            </div>
          ) : null}

          <input
            type="text"
            required
            autoFocus
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            data-testid="room-passcode-input"
            placeholder="Nhập mật khẩu phòng..."
            className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={retrying}
              className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              {retrying ? "Đang xác thực..." : "Vào phòng học"}
            </button>
            <Link
              href="/classroom"
              className="inline-flex h-11 items-center rounded-lg border border-[var(--border-hairline)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Quay lại
            </Link>
          </div>
        </form>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-xl border border-rose-300/70 bg-[var(--bg-surface)] p-8 text-center dark:border-rose-800/70">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-600 dark:text-rose-400" />
          <h1 className="mt-4 font-serif text-xl font-bold text-[var(--text-primary)]">
            {errorMessage}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            Phòng <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono">{roomCode}</code> có thể đã hết hạn, tự đóng hoặc kết nối máy chủ bị gián đoạn.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadRoom()}
              disabled={retrying}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
              Thử lại
            </button>
            <Link
              href="/classroom"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay về Sảnh phòng học
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-64 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  return <ClassroomRoomClient session={session} article={article} />;
}
