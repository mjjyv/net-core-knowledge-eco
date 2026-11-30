"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { AlertCircle, KeyRound, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

const DEV_DEMO_ACCOUNTS = [
  { label: "Host (Quản trị)", username: "admin_demo", password: "Admin@123456" },
  { label: "Presenter (Giảng viên)", username: "presenter_demo", password: "Presenter@123456" },
  { label: "Audience (Học viên)", username: "user_demo", password: "User@123456" }
];

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await login({ username: username.trim(), password });
      router.push("/account");
    } catch (err) {
      if (err instanceof EcosystemApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Không thể đăng nhập lúc này. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
              Đăng nhập hệ sinh thái
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Truy cập hồ sơ cá nhân, Studio tác giả và phòng học trực tuyến
            </p>
          </div>
        </div>

        {isAuthenticated ? (
          <div className="mb-5 rounded-lg border border-emerald-300/70 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            Bạn đang đăng nhập sẵn.{" "}
            <Link href="/account" className="font-semibold underline">
              Đi tới trang Tài khoản →
            </Link>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-lg border border-rose-300/70 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
              Tên đăng nhập hoặc Email
            </label>
            <input
              id="username"
              name="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="presenter_demo"
              className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
              Mật khẩu
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {submitting ? "Đang xác thực..." : "Đăng nhập"}
          </button>
        </form>

        {process.env.NODE_ENV !== "production" ? (
          <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Tài khoản trải nghiệm nhanh (Dev)
            </p>
            <div className="flex flex-wrap gap-2">
              {DEV_DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => {
                    setUsername(acc.username);
                    setPassword(acc.password);
                  }}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Đăng ký thành viên mới
          </Link>
        </p>
      </div>
    </div>
  );
}
