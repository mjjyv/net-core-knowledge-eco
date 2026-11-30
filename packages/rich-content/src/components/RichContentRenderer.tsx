import type { ArticleBlockDto } from "@ecosystem/contracts";
import { parseMarkdownBlocks, sanitizeUrl } from "../parser";
import type { HighlightedCodeMap, ParsedRichBlock } from "../types";
import { InlineMarkdown } from "./InlineMarkdown";
import { MathExpression } from "./MathExpression";
import { MermaidDiagram } from "./MermaidDiagram";
import { SandboxedIframe } from "./SandboxedIframe";

export interface RichContentRendererProps {
  markdown: string;
  serverBlocks?: ArticleBlockDto[];
  highlightedCode?: HighlightedCodeMap;
  apiBaseUrl?: string;
  className?: string;
  /**
   * Khi render bên trong trang đã có thẻ `<h1>` (bài viết, preview, playground),
   * chuyển `#` Markdown sang `role="heading" aria-level={2}` / `<h2>` để đảm bảo mỗi trang chỉ có 1 `<h1>`.
   */
  downgradeH1?: boolean;
}

function renderHeading(block: ParsedRichBlock, apiBaseUrl?: string, downgradeH1 = true) {
  const level = Math.min(6, Math.max(1, block.level ?? 1));
  const content = <InlineMarkdown text={block.raw} apiBaseUrl={apiBaseUrl} />;

  switch (level) {
    case 1:
      return downgradeH1 ? (
        <div
          role="heading"
          aria-level={2}
          className="mt-7 mb-3 font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[1.75rem]"
        >
          {content}
        </div>
      ) : (
        <h1 className="mt-7 mb-3 font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          {content}
        </h1>
      );
    case 2:
      return (
        <h2 className="mt-9 mb-3 border-b border-[var(--border-hairline)] pb-2 font-serif text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          {content}
        </h2>
      );
    case 3:
      return (
        <h3 className="mt-7 mb-2 font-sans text-lg font-bold text-[var(--text-primary)]">
          {content}
        </h3>
      );
    case 4:
      return (
        <h4 className="mt-5 mb-2 font-sans text-base font-semibold text-[var(--text-primary)]">
          {content}
        </h4>
      );
    case 5:
      return (
        <h5 className="mt-4 mb-1.5 font-sans text-sm font-semibold text-[var(--text-secondary)]">
          {content}
        </h5>
      );
    default:
      return (
        <h6 className="mt-4 mb-1.5 font-sans text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {content}
        </h6>
      );
  }
}

function renderCodeBlock(block: ParsedRichBlock, highlightedCode?: HighlightedCodeMap) {
  const code = block.code ?? "";
  const tokenLines = highlightedCode?.[block.blockId];

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[#0b0f14]">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#121821] px-4 py-2 font-mono text-[11px] text-slate-400">
        <span className="uppercase">{block.language || "text"}</span>
        <span className="opacity-70">{block.blockId}</span>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-slate-100">
        <code>
          {tokenLines
            ? tokenLines.map((line, lineIdx) => (
                <div key={lineIdx} className="min-h-[1.35em]">
                  {line.length === 0 ? (
                    "\n"
                  ) : (
                    line.map((tok, tokIdx) => (
                      <span key={tokIdx} style={tok.color ? { color: tok.color } : undefined}>
                        {tok.content}
                      </span>
                    ))
                  )}
                </div>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
}

/**
 * Bộ biên dịch & kết xuất nội dung học thuật Rich Content chuẩn CommonMark/GFM,
 * hỗ trợ KaTeX, Mermaid strict, Shiki token thuần React, SandboxedIframe và neo `data-block-id`.
 */
export function RichContentRenderer({
  markdown,
  serverBlocks,
  highlightedCode,
  apiBaseUrl,
  className,
  downgradeH1 = true
}: RichContentRendererProps) {
  const blocks = parseMarkdownBlocks(markdown, serverBlocks);

  return (
    <div className={className ?? "prose-ecosystem space-y-4 text-[var(--text-primary)]"}>
      {blocks.map((block) => {
        let body: React.ReactNode = null;

        switch (block.blockType) {
          case "heading":
            body = renderHeading(block, apiBaseUrl, downgradeH1);
            break;

          case "code":
            body = renderCodeBlock(block, highlightedCode);
            break;

          case "code:mermaid":
            body = <MermaidDiagram code={block.code ?? ""} blockId={block.blockId} />;
            break;

          case "code:sandbox":
            body = <SandboxedIframe code={block.code ?? ""} title={`Sandbox ${block.blockId}`} />;
            break;

          case "math":
            body = <MathExpression expression={block.code ?? ""} displayMode />;
            break;

          case "image": {
            const safeSrc = sanitizeUrl(block.src ?? "", apiBaseUrl);
            body = safeSrc ? (
              <figure className="my-6 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3 text-center">
                <img
                  src={safeSrc}
                  alt={block.alt ?? ""}
                  loading="lazy"
                  className="mx-auto max-h-[480px] rounded-lg object-contain"
                />
                {block.alt ? (
                  <figcaption className="mt-2.5 text-xs text-[var(--text-muted)]">{block.alt}</figcaption>
                ) : null}
              </figure>
            ) : (
              <div className="my-4 rounded-xl border border-rose-300/70 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                Hình ảnh bị chặn do URL không hợp lệ.
              </div>
            );
            break;
          }

          case "table":
            body = (
              <div className="my-5 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <table className="min-w-full divide-y divide-[var(--border-hairline)] text-left text-sm">
                  <thead className="bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <tr>
                      {(block.headers ?? []).map((cell, idx) => (
                        <th key={idx} className="px-4 py-2.5">
                          <InlineMarkdown text={cell} apiBaseUrl={apiBaseUrl} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {(block.rows ?? []).map((row, rowIdx) => (
                      <tr key={rowIdx} className="transition-colors hover:bg-[var(--bg-subtle)]/60">
                        {row.map((cell, cellIdx) => (
                          <td key={cellIdx} className="px-4 py-2.5 text-[var(--text-primary)]">
                            <InlineMarkdown text={cell} apiBaseUrl={apiBaseUrl} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            break;

          case "blockquote":
            body = (
              <blockquote className="my-5 rounded-r-lg border-l-3 border-[var(--accent-primary)] bg-[var(--accent-soft)] px-4 py-3 font-serif text-base italic text-[var(--text-primary)]">
                <InlineMarkdown text={block.raw} apiBaseUrl={apiBaseUrl} />
              </blockquote>
            );
            break;

          case "list":
            body = block.ordered ? (
              <ol className="my-4 list-decimal space-y-2 pl-6 text-[1.03125rem] leading-[1.7] text-[var(--text-primary)]">
                {(block.items ?? []).map((item, idx) => (
                  <li key={idx}>
                    <InlineMarkdown text={item} apiBaseUrl={apiBaseUrl} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul className="my-4 list-disc space-y-2 pl-6 text-[1.03125rem] leading-[1.7] text-[var(--text-primary)]">
                {(block.items ?? []).map((item, idx) => (
                  <li key={idx}>
                    <InlineMarkdown text={item} apiBaseUrl={apiBaseUrl} />
                  </li>
                ))}
              </ul>
            );
            break;

          case "hr":
            body = <hr className="my-7 border-[var(--border-hairline)]" />;
            break;

          case "paragraph":
          default:
            body = (
              <p className="text-[1.03125rem] leading-[1.72] text-[var(--text-primary)]">
                <InlineMarkdown text={block.raw} apiBaseUrl={apiBaseUrl} />
              </p>
            );
            break;
        }

        return (
          <div
            key={block.blockId}
            id={block.blockId}
            data-block-id={block.blockId}
            data-block-type={block.blockType}
            className="scroll-mt-24"
          >
            {body}
          </div>
        );
      })}
    </div>
  );
}
