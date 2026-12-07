"use client";

import {
  BookOpen,
  ChevronDown,
  Code2,
  FileText,
  HardDrive,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Network,
  PenSquare,
  Radio,
  ShieldCheck,
  UserCircle2,
  X
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

const PRIMARY_NAV_ITEMS = [
  { href: "/", label: "Trang chủ", icon: BookOpen },
  { href: "/taxonomy", label: "Cây Tri Thức", icon: Layers },
  { href: "/articles", label: "Bài viết", icon: FileText },
  { href: "/workspace", label: "Workspace", icon: HardDrive },
  { href: "/classroom", label: "Phòng học", icon: Radio }
];

const ROLE_BADGE_MAP: Record<string, string> = {
  Host: "border-teal-300/70 bg-teal-50 text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/70 dark:text-teal-300",
  Presenter:
    "border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/70 dark:text-emerald-300",
  Audience:
    "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
};

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, hasRole, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const canAuthor = isAuthenticated && hasRole("Host", "Presenter");
  const isHost = isAuthenticated && hasRole("Host");

  const accountToolActive =
    isRouteActive(pathname, "/account") ||
    isRouteActive(pathname, "/architecture") ||
    isRouteActive(pathname, "/playground") ||
    isRouteActive(pathname, "/studio") ||
    isRouteActive(pathname, "/admin");

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    await logout();
    router.push("/");
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-4 xl:gap-6">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[var(--text-primary)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[var(--accent-on-primary)]">
                <BookOpen className="h-5 w-5" />
              </span>
              <span className="font-serif text-lg font-bold tracking-tight whitespace-nowrap">
                The Ecosystem
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Điều hướng chính">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />

            {isLoading ? (
              <div className="hidden h-9 w-36 animate-pulse rounded-lg bg-[var(--bg-subtle)] sm:block" />
            ) : isAuthenticated && user ? (
              <div className="hidden items-center gap-2 sm:flex">
                {/* Account Hover/Click Dropdown chứa Kiến trúc, Playground, Studio, Quản trị */}
                <div
                  className="relative"
                  onMouseEnter={() => setAccountMenuOpen(true)}
                  onMouseLeave={() => setAccountMenuOpen(false)}
                >
                  <Link
                    href="/account"
                    data-testid="nav-account-trigger"
                    onFocus={() => setAccountMenuOpen(true)}
                    className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                      accountToolActive
                        ? "border-[var(--accent-primary)]/60 bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <UserCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span className="max-w-[110px] truncate">{user.username}</span>
                    <span
                      className={`hidden shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold md:inline-flex ${
                        ROLE_BADGE_MAP[user.role] ?? ROLE_BADGE_MAP.Audience
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3 shrink-0" />
                      {user.role}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
                        accountMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </Link>

                  {accountMenuOpen ? (
                    <div
                      data-testid="nav-account-dropdown"
                      className="absolute top-full right-0 z-50 w-56 pt-1.5"
                    >
                      <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
                        <div className="border-b border-[var(--border-hairline)] px-2.5 py-2">
                          <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                            {user.fullName || user.username}
                          </p>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">
                            {user.email}
                          </p>
                        </div>

                        <div className="space-y-0.5 py-1">
                          <Link
                            href="/account"
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                              isRouteActive(pathname, "/account")
                                ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                                : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <UserCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Hồ sơ tài khoản</span>
                          </Link>

                          <Link
                            href="/architecture"
                            data-testid="nav-architecture-link"
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                              isRouteActive(pathname, "/architecture")
                                ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                                : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <Network className="h-3.5 w-3.5 shrink-0" />
                            <span>Kiến trúc hệ thống</span>
                          </Link>

                          <Link
                            href="/playground"
                            data-testid="nav-playground-link"
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                              isRouteActive(pathname, "/playground")
                                ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                                : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <Code2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Playground AST</span>
                          </Link>

                          {canAuthor ? (
                            <Link
                              href="/studio"
                              data-testid="nav-studio-link"
                              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                                isRouteActive(pathname, "/studio")
                                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                                  : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                              }`}
                            >
                              <PenSquare className="h-3.5 w-3.5 shrink-0" />
                              <span>Studio Tác giả</span>
                            </Link>
                          ) : null}

                          {isHost ? (
                            <Link
                              href="/admin"
                              data-testid="nav-admin-link"
                              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                                isRouteActive(pathname, "/admin")
                                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                                  : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                              }`}
                            >
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                              <span>Quản trị hệ thống</span>
                            </Link>
                          ) : null}
                        </div>

                        <div className="border-t border-[var(--border-hairline)] pt-1">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50"
                          >
                            <LogOut className="h-3.5 w-3.5 shrink-0" />
                            <span>Đăng xuất</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <div
                  className="relative"
                  onMouseEnter={() => setAccountMenuOpen(true)}
                  onMouseLeave={() => setAccountMenuOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    <span>Công cụ</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>

                  {accountMenuOpen ? (
                    <div className="absolute top-full right-0 z-50 w-48 pt-1.5">
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
                        <Link
                          href="/architecture"
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Network className="h-3.5 w-3.5 shrink-0" />
                          <span>Kiến trúc hệ thống</span>
                        </Link>
                        <Link
                          href="/playground"
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Code2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Playground AST</span>
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </div>

                <Link
                  href="/login"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm font-medium whitespace-nowrap text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>Đăng nhập</span>
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 shrink-0 items-center rounded-lg bg-[var(--accent-primary)] px-3.5 text-sm font-semibold whitespace-nowrap text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              data-testid="mobile-menu-button"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            id="mobile-nav-drawer"
            data-testid="mobile-nav-drawer"
            className="fixed top-0 right-0 flex h-full w-full max-w-xs flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-hairline)] px-4">
              <span className="font-serif text-base font-bold text-[var(--text-primary)]">
                Điều hướng
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Điều hướng di động">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="my-2 border-t border-[var(--border-hairline)] pt-2">
                <p className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Công cụ &amp; Quản trị
                </p>

                <Link
                  href="/architecture"
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isRouteActive(pathname, "/architecture")
                      ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Network className="h-4 w-4 shrink-0" />
                  <span>Kiến trúc hệ thống</span>
                </Link>

                <Link
                  href="/playground"
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isRouteActive(pathname, "/playground")
                      ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Code2 className="h-4 w-4 shrink-0" />
                  <span>Playground AST</span>
                </Link>

                {canAuthor ? (
                  <Link
                    href="/studio"
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isRouteActive(pathname, "/studio")
                        ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <PenSquare className="h-4 w-4 shrink-0" />
                    <span>Studio Tác Giả</span>
                  </Link>
                ) : null}

                {isHost ? (
                  <Link
                    href="/admin"
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isRouteActive(pathname, "/admin")
                        ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Trung Tâm Quản Trị</span>
                  </Link>
                ) : null}
              </div>

              <div className="my-3 border-t border-[var(--border-hairline)] pt-3">
                <ThemeToggle compact={false} className="w-full justify-start" />
              </div>
            </nav>

            <div className="border-t border-[var(--border-hairline)] p-4">
              {isAuthenticated && user ? (
                <div className="space-y-2.5">
                  <Link
                    href="/account"
                    className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text-primary)]">
                      <UserCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                      <span className="truncate">{user.username}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        ROLE_BADGE_MAP[user.role] ?? ROLE_BADGE_MAP.Audience
                      }`}
                    >
                      {user.role}
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)]"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--accent-primary)] px-3 text-sm font-semibold text-[var(--accent-on-primary)]"
                  >
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
