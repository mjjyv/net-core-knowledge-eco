"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

export interface ArticleShareButtonProps {
  title: string;
  slug: string;
}

export function ArticleShareButton({ title, slug }: ArticleShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/articles/${slug}`
        : `/articles/${slug}`;

    try {
      if (navigator.share && window.matchMedia("(max-width: 768px)").matches) {
        await navigator.share({ title, url });
        return;
      }
    } catch {
      /* fallback to clipboard */
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore clipboard denied */
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      data-testid="share-article-button"
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Đã chép liên kết</span>
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5" />
          <span>Chia sẻ</span>
        </>
      )}
    </button>
  );
}
