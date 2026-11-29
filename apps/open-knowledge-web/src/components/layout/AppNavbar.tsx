"use client";

import { BookOpen, Code2, FileText, HardDrive, Layers, LogIn, LogOut, PenSquare, Radio, ShieldCheck, UserCircle2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";

const NAV_ITEMS = [
  { href: "/", label: "Trang chủ", icon: BookOpen },
  { href: "/taxonomy", label: "Cây Tri Thức", icon: Layers },
  { href: "/articles", label: "Bài viết", icon: FileText },
  { href: "/workspace", label: "Workspace", icon: HardDrive },
  { href: "/classroom", label: "Phòng học", icon: Radio },
  { href: "/playground", label: "Playground", icon: Code2 }
];

const ROLE_BADGE_MAP: Record<string, string> = {
  Host: "bg-indigo-100 text-indigo-800 border-indigo-200",
  Presenter: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Audience: "bg-slate-100 text-slate-700 border-slate-200"
};

export function AppNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, hasRole, logout } = useAuth();
  const canAuthor = isAuthenticated && hasRole("Host", "Presenter");

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-bold tracking-tight sm:text-base">The Ecosystem</span>
              <span className="text-[11px] font-medium text-slate-500">Open Knowledge Portal</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            {canAuthor ? (
              <Link
                href="/studio"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  pathname.startsWith("/studio")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <PenSquare className="h-4 w-4" />
                Studio
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isLoading ? (
            <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100" />
          ) : isAuthenticated && user ? (
            <div className="flex items-center gap-2.5">
              <Link
                href="/account"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100"
              >
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                <span className="max-w-[120px] truncate">{user.username}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                    ROLE_BADGE_MAP[user.role] ?? ROLE_BADGE_MAP.Audience
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {user.role}
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LogIn className="h-4 w-4" />
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
