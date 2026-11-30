"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

interface ArticleCopyMarkdownButtonProps {
  markdown: string;
}

export function ArticleCopyMarkdownButton({ markdown }: ArticleCopyMarkdownButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard permission denied
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      data-testid="copy-markdown-button"
      title="Sao chép nội dung Markdown gốc"
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Đã chép Markdown</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>Copy Markdown</span>
        </>
      )}
    </button>
  );
}
