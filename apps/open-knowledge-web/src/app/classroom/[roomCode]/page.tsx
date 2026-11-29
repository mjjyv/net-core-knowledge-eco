"use client";

import {
  EcosystemApiError,
  type ArticleDetailResponseDto,
  type ClassroomSessionDetailResponseDto
} from "@ecosystem/contracts";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (isLoading || !isAuthenticated || !roomCode) {
      return;
    }

    let active = true;
    async function loadRoom() {
      try {
        await webApiClient.sessions.join(roomCode);
        const detail = await webApiClient.sessions.getByRoomCode(roomCode);
        let linkedArticle: ArticleDetailResponseDto | null = null;
        if (detail.articleId) {
          linkedArticle = await webApiClient.articles.getById(detail.articleId).catch(() => null);
        }
        if (active) {
          setSession(detail);
          setArticle(linkedArticle);
        }
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof EcosystemApiError ? err.message : "Không thể tham gia phòng học."
          );
        }
      }
    }

    void loadRoom();
    return () => {
      active = false;
    };
  }, [isLoading, isAuthenticated, roomCode]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8">
          <h1 className="text-lg font-bold text-slate-900">Cần đăng nhập để vào phòng {roomCode}</h1>
          <Link
            href="/login"
            className="mt-4 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-sm text-rose-700">
          {errorMessage}
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return <ClassroomRoomClient session={session} article={article} />;
}
