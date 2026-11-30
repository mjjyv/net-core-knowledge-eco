"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

export interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

/**
 * Nút chuyển đổi giao diện Sáng (Editorial Paper) / Tối (Deep Ink Charcoal).
 */
export function ThemeToggle({ compact = true, className = "" }: ThemeToggleProps) {
  const { theme, mounted, toggleTheme } = useTheme();
  const isDark = mounted && theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      data-testid="theme-toggle"
      aria-label={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
      title={isDark ? "Chế độ Sáng (Light Mode)" : "Chế độ Tối (Dark Mode)"}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${
        compact ? "w-10 px-0" : "px-3"
      } ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
      {!compact ? <span>{isDark ? "Chế độ Sáng" : "Chế độ Tối"}</span> : null}
    </button>
  );
}
