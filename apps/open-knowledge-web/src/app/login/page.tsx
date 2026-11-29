"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { AlertCircle, KeyRound, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

const DEV_DEMO_ACCOUNTS = [
  { label: "Host (Admin)", username: "admin_demo", password: "Admin@123456" },
  { label: "Presenter", username: "presenter_demo", password: "Presenter@123456" },
  { label: "Audience", username: "user_demo", password: "User@123456" }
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
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Đăng nhập hệ sinh thái</h1>
            <p className="text-xs text-slate-500">JWT Bearer + HttpOnly Refresh Token Rotation</p>
          </div>
        </div>

        {isAuthenticated ? (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            Bạn đang đăng nhập sẵn.{" "}
            <Link href="/account" className="font-semibold underline">
              Đi tới trang Tài khoản →
            </Link>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-slate-700">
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-slate-700">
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {submitting ? "Đang xác thực..." : "Đăng nhập"}
          </button>
        </form>

        {process.env.NODE_ENV !== "production" ? (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Điền nhanh tài khoản Seed (Dev)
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
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <p className="mt-6 text-center text-xs text-slate-500">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Đăng ký thành viên mới
          </Link>
        </p>
      </div>
    </div>
  );
}
