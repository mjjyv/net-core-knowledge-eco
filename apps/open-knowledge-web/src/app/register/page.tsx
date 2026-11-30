"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { AlertCircle, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("22");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        age: Number.parseInt(age, 10) || 18,
        phoneNumber: phoneNumber.trim() ? phoneNumber.trim() : null,
        password,
        confirmPassword
      });
      router.push("/account");
    } catch (err) {
      if (err instanceof EcosystemApiError) {
        setErrorMessage(err.message);
        if (err.validationErrors) {
          setFieldErrors(err.validationErrors);
        }
      } else {
        setErrorMessage("Không thể đăng ký tài khoản lúc này.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-lg flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
              Đăng ký tài khoản mới
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Khởi tạo tài khoản học viên để tham gia phòng học &amp; lưu trữ ghi chú
            </p>
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 space-y-1.5 rounded-lg border border-rose-300/70 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
          >
            <div className="flex items-start gap-2 font-semibold">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            {Object.entries(fieldErrors).map(([field, messages]) => (
              <p key={field} className="pl-6 text-[11px]">
                <span className="font-semibold">{field}:</span> {messages.join(" ")}
              </p>
            ))}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-username" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                Tên đăng nhập (3-20 ký tự)
              </label>
              <input
                id="reg-username"
                type="text"
                required
                minLength={3}
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="nguyen_van_a"
                className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-age" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                Tuổi (18-60)
              </label>
              <input
                id="reg-age"
                type="number"
                required
                min={18}
                max={60}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="member@ecosystem.vn"
                className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                Số điện thoại (tùy chọn)
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0901234567"
                className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                Mật khẩu (hoa, thường, số)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Member@123"
                className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]">
                Xác nhận mật khẩu
              </label>
              <input
                id="reg-confirm"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Member@123"
                className="h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? "Đang khởi tạo tài khoản..." : "Đăng ký tài khoản"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Đăng nhập tại đây
          </Link>
        </p>
      </div>
    </div>
  );
}
