"use client";

import { FilePlus2, FolderTree, LayoutList, ShieldAlert, Youtube } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

const STUDIO_TABS = [
  { href: "/studio", label: "Quản lý bài viết", icon: LayoutList, hostOnly: false },
  { href: "/studio/articles/new", label: "Soạn bài viết", icon: FilePlus2, hostOnly: false },
  { href: "/studio/ingestion", label: "Hàng đợi YouTube", icon: Youtube, hostOnly: false },
  { href: "/studio/taxonomy", label: "Quản trị Taxonomy", icon: FolderTree, hostOnly: true }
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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Author &amp; Admin Studio · Phase 20
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        <nav className="flex flex-wrap gap-1.5" aria-label="Studio navigation">
          {STUDIO_TABS.filter((tab) => !tab.hostOnly || isHost).map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : !isAuthenticated ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
          <ShieldAlert className="mx-auto h-9 w-9 text-amber-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Yêu cầu đăng nhập Studio</h2>
          <p className="mt-1 text-sm text-slate-600">
            Khu vực soạn thảo CMS và YouTube Queue chỉ dành cho tài khoản{" "}
            <code className="rounded bg-amber-100 px-1 font-mono text-xs">Presenter</code> hoặc{" "}
            <code className="rounded bg-amber-100 px-1 font-mono text-xs">Host</code>.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Đi tới trang Đăng nhập
          </Link>
        </div>
      ) : !canAuthor ? (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
          <ShieldAlert className="mx-auto h-9 w-9 text-rose-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Không đủ quyền tác nghiệp (403)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Tài khoản hiện tại (<strong>{user?.username}</strong> · Role: <strong>{user?.role}</strong>) chỉ có quyền đọc và tương tác học viên.
          </p>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
