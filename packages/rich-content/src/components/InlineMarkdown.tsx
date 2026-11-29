import type { ReactNode } from "react";
import { sanitizeUrl } from "../parser";
import { MathExpression } from "./MathExpression";

const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\$[^$\n]+\$|!\[[^\]]*\]\([^)\n]+\)|\[[^\]]+\]\([^)\n]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/;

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
          className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-indigo-700"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("$") && token.endsWith("$")) {
      nodes.push(<MathExpression key={key} expression={token.slice(1, -1)} displayMode={false} />);
    } else if (token.startsWith("![")) {
      const inner = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/.exec(token);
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
            className="my-2 inline-block max-h-96 rounded-xl border border-slate-200"
          />
        );
      } else {
        nodes.push(alt || token);
      }
    } else if (token.startsWith("[")) {
      const inner = /^\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/.exec(token);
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
            className="font-medium text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-800"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(
          <span key={key} className="rounded bg-rose-50 px-1 text-rose-700" title="URL bị chặn vì bảo mật">
            {label}
          </span>
        );
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic text-slate-800">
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
