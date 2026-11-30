import type { ReactNode } from "react";
import { sanitizeUrl } from "../parser";
import { MathExpression } from "./MathExpression";

const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\$[^$\n]+\$|!\[[^\]]*\]\((?:\([^)\n]*\)|[^()\n])+\)|\[[^\]]+\]\((?:\([^)\n]*\)|[^()\n])+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/;

export interface InlineMarkdownProps {
  text: string;
  apiBaseUrl?: string;
}

/**
 * Trình kết xuất cú pháp inline Markdown hoàn toàn bằng React JSX (tuyệt đối không chèn HTML thô),
 * tự động vô hiệu hóa các thẻ <script> và liên kết độc hại như javascript: / data:text/html.
 */
export function InlineMarkdown({ text, apiBaseUrl }: InlineMarkdownProps) {
  if (!text) {
    return null;
  }

  const nodes: ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  while (remaining.length > 0) {
    const match = INLINE_TOKEN_RE.exec(remaining);
    if (!match || match.index === undefined) {
      nodes.push(remaining);
      break;
    }

    if (match.index > 0) {
      nodes.push(remaining.slice(0, match.index));
    }

    const token = match[0];
    const key = `tok-${keyIndex++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.84em] text-[var(--accent-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("$") && token.endsWith("$")) {
      nodes.push(<MathExpression key={key} expression={token.slice(1, -1)} displayMode={false} />);
    } else if (token.startsWith("![")) {
      const inner = /^!\[([^\]]*)\]\(((?:\([^)\n]*\)|[^()\n])+?)(?:\s+"[^"]*")?\)$/.exec(token);
      const alt = inner?.[1] ?? "";
      const rawUrl = inner?.[2] ?? "";
      const safeSrc = sanitizeUrl(rawUrl, apiBaseUrl);

      if (safeSrc) {
        nodes.push(
          <img
            key={key}
            src={safeSrc}
            alt={alt}
            loading="lazy"
            className="my-2 inline-block max-h-96 rounded-xl border border-[var(--border-hairline)]"
          />
        );
      } else {
        nodes.push(alt || token);
      }
    } else if (token.startsWith("[")) {
      const inner = /^\[([^\]]+)\]\(((?:\([^)\n]*\)|[^()\n])+?)(?:\s+"[^"]*")?\)$/.exec(token);
      const label = inner?.[1] ?? token;
      const rawUrl = inner?.[2] ?? "";
      const safeHref = sanitizeUrl(rawUrl, apiBaseUrl);

      if (safeHref) {
        const isExternal = safeHref.startsWith("http://") || safeHref.startsWith("https://");
        nodes.push(
          <a
            key={key}
            href={safeHref}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer nofollow" : undefined}
            className="font-medium text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-3 hover:text-[var(--accent-primary-hover)]"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(
          <span
            key={key}
            className="inline-flex items-center gap-1 rounded-md border border-rose-300/70 bg-rose-50 px-1.5 py-0.5 text-[0.9em] text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
            title="URL bị chặn vì lý do bảo mật"
          >
            <span className="line-through opacity-80">{label}</span>
            <span className="text-[11px] font-semibold">[đã chặn]</span>
          </span>
        );
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic text-[var(--text-primary)]/90">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    remaining = remaining.slice(match.index + token.length);
  }

  return <>{nodes}</>;
}
