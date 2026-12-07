"use client";

import {
  EcosystemApiError,
  type ArticleDetailResponseDto,
  type ClassroomSessionDetailResponseDto
} from "@ecosystem/contracts";
import { AlertCircle, ArrowLeft, Clock, RefreshCw, ShieldX, UserCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { ClassroomRoomClient } from "@/components/realtime/ClassroomRoomClient";
import { webApiClient } from "@/lib/client-api";
import { asRecord, createSignalRConnection, readBool, readStr } from "@/lib/realtime/signalr-client";

type AdmissionGateState = "loading" | "pending" | "rejected" | "approved" | "error";

export default function ClassroomRoomPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = decodeURIComponent(params?.roomCode ?? "");
  const { user, accessToken, isLoading, isAuthenticated } = useAuth();

  const [session, setSession] = useState<ClassroomSessionDetailResponseDto | null>(null);
  const [article, setArticle] = useState<ArticleDetailResponseDto | null>(null);
  const [gateState, setGateState] = useState<AdmissionGateState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const tokenRef = useRef<string | null>(accessToken);
  tokenRef.current = accessToken;

  const hydrateApprovedRoom = useCallback(async () => {
    const detail = await webApiClient.sessions.getByRoomCode(roomCode);
    const firstArticleId = detail.articleId ?? detail.articles?.[0]?.id ?? null;
    let linkedArticle: ArticleDetailResponseDto | null = null;
    if (firstArticleId) {
      linkedArticle = await webApiClient.articles
        .getById(firstArticleId, undefined, false)
        .catch(() => null);
    }
    setSession(detail);
    setArticle(linkedArticle);
    setGateState("approved");
    setErrorMessage(null);
  }, [roomCode]);

  const requestEntry = useCallback(async () => {
    if (!isAuthenticated || !roomCode) {
      return;
    }

    setRetrying(true);
    setErrorMessage(null);
    try {
      const participant = await webApiClient.sessions.join(roomCode);
      const statusName = participant.admissionStatusName ?? "Approved";

      if (statusName === "Approved") {
        await hydrateApprovedRoom();
      } else if (statusName === "Rejected") {
        setGateState("rejected");
      } else {
        const detail = await webApiClient.sessions.getByRoomCode(roomCode).catch(() => null);
        if (detail) {
          setSession(detail);
        }
        setGateState("pending");
      }
    } catch (err) {
      setGateState("error");
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể tham gia phòng học."
      );
    } finally {
      setRetrying(false);
    }
  }, [isAuthenticated, roomCode, hydrateApprovedRoom]);

  useEffect(() => {
    if (isLoading || !isAuthenticated || !roomCode) {
      return;
    }
    void requestEntry();
  }, [isLoading, isAuthenticated, roomCode, requestEntry]);

  // Real-time Waiting Room: notify host via SignalR + listen for instant approval/rejection + poll fallback
  useEffect(() => {
    if (gateState !== "pending" || !accessToken || !roomCode || !user?.id) {
      return;
    }

    let cancelled = false;
    const waitingHub = createSignalRConnection("/hubs/classroom", () => tokenRef.current);

    waitingHub.on("JoinApprovalUpdated", (raw) => {
      const o = asRecord(raw);
      const targetUserId = readStr(o, "userId", "UserId");
      const approved = readBool(o, "approved", "Approved");
      if (targetUserId !== user.id) return;

      if (approved) {
        void hydrateApprovedRoom();
      } else {
        setGateState("rejected");
      }
    });

    async function startWaiting() {
      try {
        await waitingHub.start();
        if (cancelled) return;
        await waitingHub.invoke("RequestJoinApproval", roomCode);
      } catch {
        /* polling fallback continues below */
      }
    }

    void startWaiting();

    const pollTimer = window.setInterval(() => {
      void webApiClient.sessions
        .getByRoomCode(roomCode)
        .then((detail) => {
          if (cancelled) return;
          const me = detail.participants.find((p) => p.userId === user.id);
          if (me?.admissionStatusName === "Approved") {
            void hydrateApprovedRoom();
          } else if (me?.admissionStatusName === "Rejected") {
            setGateState("rejected");
          }
        })
        .catch(() => {});
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      void waitingHub.stop();
    };
  }, [gateState, accessToken, roomCode, user?.id, hydrateApprovedRoom]);

  if (isLoading || (isAuthenticated && gateState === "loading")) {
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

  if (gateState === "pending") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16" data-testid="classroom-waiting-room">
        <div className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <UserCheck className="h-6 w-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5 animate-pulse" />
            Đang chờ chủ phòng xác nhận
          </div>
          <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
            Xin vào phòng {roomCode}
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Yêu cầu tham gia của bạn ({user?.username}) đã được gửi tới chủ phòng{" "}
            <strong className="text-[var(--text-primary)]">{session?.hostName ?? "Host"}</strong>.
            Trang sẽ tự động mở phòng ngay khi chủ phòng bấm chấp nhận.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void requestEntry()}
              disabled={retrying}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
              Kiểm tra lại
            </button>
            <Link
              href="/classroom"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-4 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay về Sảnh
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (gateState === "rejected") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16" data-testid="classroom-rejected-notice">
        <div className="space-y-4 rounded-2xl border border-rose-300/70 bg-[var(--bg-surface)] p-8 text-center dark:border-rose-800/70">
          <ShieldX className="mx-auto h-10 w-10 text-rose-600 dark:text-rose-400" />
          <h1 className="font-serif text-xl font-bold text-[var(--text-primary)]">
            Yêu cầu vào phòng {roomCode} chưa được chấp nhận
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Chủ phòng đã từ chối yêu cầu tham gia lần này. Bạn có thể gửi lại yêu cầu hoặc quay về danh sách phòng học.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void requestEntry()}
              disabled={retrying}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              Gửi lại yêu cầu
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

  if (gateState === "error" || errorMessage) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-xl border border-rose-300/70 bg-[var(--bg-surface)] p-8 text-center dark:border-rose-800/70">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-600 dark:text-rose-400" />
          <h1 className="mt-4 font-serif text-xl font-bold text-[var(--text-primary)]">
            {errorMessage ?? "Không thể truy cập phòng học"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            Phòng <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono">{roomCode}</code> có thể đã hết hạn, tự đóng hoặc kết nối máy chủ bị gián đoạn.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void requestEntry()}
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
