"use client";

import { FilePlus2, FolderTree, LayoutList, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

const STUDIO_TABS = [
  { href: "/studio", label: "Quản lý bài viết", icon: LayoutList, hostOnly: false },
  { href: "/studio/articles/new", label: "Soạn bài viết", icon: FilePlus2, hostOnly: false },
  { href: "/studio/taxonomy", label: "Cây Tri Thức", hostOnly: true, icon: FolderTree }
];

export function StudioShell({
  title,
  subtitle,
  children
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { isLoading, isAuthenticated, hasRole, user } = useAuth();
  const canAuthor = hasRole("Host", "Presenter");
  const isHost = hasRole("Host");

  return (
    <div className="min-h-full bg-[var(--bg-canvas)]">
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-7 sm:px-6 lg:flex-row lg:items-end lg:px-8">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Studio Tác Giả &amp; Quản Trị
            </span>
            <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>

          <nav className="flex flex-wrap gap-1.5" aria-label="Điều hướng Studio">
            {STUDIO_TABS.filter((tab) => !tab.hostOnly || isHost).map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        ) : !isAuthenticated ? (
          <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-8 text-center dark:border-amber-700/60 dark:bg-amber-950/40">
            <ShieldAlert className="mx-auto h-9 w-9 text-amber-600 dark:text-amber-400" />
            <h2 className="mt-3 font-serif text-xl font-bold text-[var(--text-primary)]">
              Yêu cầu đăng nhập Studio
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Khu vực soạn thảo và quản lý bài viết chỉ dành cho tài khoản Giảng viên hoặc Quản trị viên.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
            >
              Đi tới trang Đăng nhập
            </Link>
          </div>
        ) : !canAuthor ? (
          <div className="rounded-xl border border-rose-300/70 bg-rose-50 p-8 text-center dark:border-rose-800/70 dark:bg-rose-950/40">
            <ShieldAlert className="mx-auto h-9 w-9 text-rose-600 dark:text-rose-400" />
            <h2 className="mt-3 font-serif text-xl font-bold text-[var(--text-primary)]">
              Không đủ quyền truy cập
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Tài khoản <strong>{user?.username}</strong> ({user?.role}) chỉ có quyền đọc và tương tác trong phòng học.
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
