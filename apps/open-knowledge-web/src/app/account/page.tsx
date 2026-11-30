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
            err instanceof EcosystemApiError ? err.message : "Không thể tải hồ sơ tài khoản."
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
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="h-48 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
          <KeyRound className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h1 className="mt-4 font-serif text-2xl font-bold text-[var(--text-primary)]">
            Cần đăng nhập để xem hồ sơ
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Vui lòng đăng nhập để kiểm tra thông tin tài khoản, quyền hạn và phiên làm việc hiện tại.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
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
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <UserCircle2 className="h-8 w-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
                {profile.username}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-primary)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {profile.role}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{profile.email}</p>
            {expiresAt ? (
              <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                Phiên hết hạn lúc: {new Date(expiresAt).toLocaleString("vi-VN")}
              </p>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={refreshing}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Xoay vòng Refresh Token
        </button>
      </div>

      {statusMessage ? (
        <div className="rounded-lg border border-emerald-300/70 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          {statusMessage}
        </div>
      ) : null}

      {fetchError ? (
        <div className="rounded-lg border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          {fetchError}
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-serif text-lg font-bold text-[var(--text-primary)]">
            Quyền Hạn Trong Hệ Thống
          </h2>
          <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
            <li className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <span className="text-[var(--text-primary)]">Đọc bài viết &amp; Tải gói Markdown ZIP</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                Cho phép
              </span>
            </li>
            <li className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <span className="text-[var(--text-primary)]">Soạn thảo &amp; Xuất bản bài viết</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  hasRole("Host", "Presenter")
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {hasRole("Host", "Presenter") ? "Cho phép" : "Chỉ Host/Presenter"}
              </span>
            </li>
            <li className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <span className="text-[var(--text-primary)]">Quản trị Cây Tri Thức 4 tầng</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  hasRole("Host")
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {hasRole("Host") ? "Toàn quyền Host" : "Chỉ Host"}
              </span>
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-serif text-lg font-bold text-[var(--text-primary)]">
            Thông Tin Phiên &amp; Claims
          </h2>
          {claimsData ? (
            <div className="mt-4 space-y-3">
              <p className="rounded-lg bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary)]">
                {claimsData.greeting}
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {claimsData.claims.map((claim, index) => (
                  <div
                    key={`${claim.type}-${index}`}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
                  >
                    <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                      {claim.type}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                      {claim.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[var(--text-muted)]">
              {fetchError ? "Chưa đồng bộ được danh sách claims." : "Đang đồng bộ danh sách claims..."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
