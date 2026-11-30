import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/taxonomy", label: "Cây Tri Thức" },
  { href: "/articles", label: "Thư Viện Bài Viết" },
  { href: "/workspace", label: "PKM Workspace" },
  { href: "/classroom", label: "Phòng Học" },
  { href: "/playground", label: "Playground" }
];

export function AppFooter() {
  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-[var(--text-secondary)] sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <p className="font-serif text-base font-semibold text-[var(--text-primary)]">
            The Ecosystem
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Cổng thư viện tri thức phân tầng, ghi chú cá nhân ngoại tuyến & cộng tác thời gian thực.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium" aria-label="Liên kết chân trang">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-primary)]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
