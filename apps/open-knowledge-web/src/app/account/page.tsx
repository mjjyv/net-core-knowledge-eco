"use client";

import {
  EcosystemApiError,
  type UserClaimsSummaryDto,
  type UserResponseDto
} from "@ecosystem/contracts";
import { KeyRound, RefreshCw, ShieldCheck, UserCircle2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";

export default function AccountPage() {
  const { user, accessToken, expiresAt, isAuthenticated, isLoading, hasRole, refreshSession } =
    useAuth();

  const [meData, setMeData] = useState<UserResponseDto | null>(null);
  const [claimsData, setClaimsData] = useState<UserClaimsSummaryDto | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading || !isAuthenticated) {
      return;
    }

    let active = true;
    setFetchError(null);

    void Promise.all([webApiClient.auth.me(), webApiClient.auth.claims()])
      .then(([me, claims]) => {
        if (active) {
          setMeData(me);
          setClaimsData(claims);
        }
      })
      .catch((err) => {
        if (active) {
          setFetchError(
            err instanceof EcosystemApiError ? err.message : "Không thể tải hồ sơ JWT từ WebAPI."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [isLoading, isAuthenticated, accessToken]);

  async function handleManualRefresh() {
    setRefreshing(true);
    setStatusMessage(null);
    const next = await refreshSession();
    setRefreshing(false);
    setStatusMessage(
      next
        ? `Đã xoay vòng Refresh Token thành công lúc ${new Date().toLocaleTimeString("vi-VN")}.`
        : "Phiên đăng nhập không còn hiệu lực để làm mới."
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <KeyRound className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">Cần đăng nhập để xem hồ sơ</h1>
          <p className="mt-2 text-sm text-slate-600">
            Trang này gọi trực tiếp các endpoint bảo mật{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">/api/v1/auth/me</code>{" "}
            và{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">/api/v1/auth/claims</code>.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Đi tới trang Đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  const profile = meData ?? user;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <UserCircle2 className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{profile.username}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                {profile.role}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">{profile.email}</p>
            {expiresAt ? (
              <p className="mt-1 font-mono text-[11px] text-slate-400">
                JWT hết hạn lúc: {new Date(expiresAt).toLocaleString("vi-VN")}
              </p>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Xoay vòng Refresh Token
        </button>
      </div>

      {statusMessage ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {statusMessage}
        </div>
      ) : null}

      {fetchError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {fetchError}
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Role Permissions Matrix */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Ma Trận Quyền Hạn Web Portal</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-700">Đọc tri thức công khai & Xuất ZIP</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Cho phép
              </span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-700">Tạo bài viết & YouTube Ingestion</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  hasRole("Host", "Presenter")
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {hasRole("Host", "Presenter") ? "Cho phép (Phase 20)" : "Chỉ Host/Presenter"}
              </span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-700">Quản trị Cây Tri Thức 4 tầng</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  hasRole("Host")
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {hasRole("Host") ? "Toàn quyền Host" : "Chỉ Host"}
              </span>
            </li>
          </ul>
        </section>

        {/* Live JWT Claims */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">JWT Claims Từ /api/v1/auth/claims</h2>
          {claimsData ? (
            <div className="mt-4 space-y-3">
              <p className="rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-medium text-indigo-800">
                {claimsData.greeting}
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {claimsData.claims.map((claim, index) => (
                  <div
                    key={`${claim.type}-${index}`}
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="truncate font-mono text-[11px] text-slate-500">{claim.type}</span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-800">
                      {claim.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">Đang đồng bộ danh sách claims...</p>
          )}
        </section>
      </div>
    </div>
  );
}
