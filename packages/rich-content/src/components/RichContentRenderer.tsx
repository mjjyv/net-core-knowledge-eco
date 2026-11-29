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
}

function renderHeading(block: ParsedRichBlock, apiBaseUrl?: string) {
  const level = Math.min(6, Math.max(1, block.level ?? 1));
  const content = <InlineMarkdown text={block.raw} apiBaseUrl={apiBaseUrl} />;

  switch (level) {
    case 1:
      return (
        <h1 className="mt-6 mb-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {content}
        </h1>
      );
    case 2:
      return (
        <h2 className="mt-8 mb-3 border-b border-slate-200 pb-2 text-xl font-bold text-slate-900 sm:text-2xl">
          {content}
        </h2>
      );
    case 3:
      return <h3 className="mt-6 mb-2 text-lg font-bold text-slate-900">{content}</h3>;
    case 4:
      return <h4 className="mt-5 mb-2 text-base font-semibold text-slate-800">{content}</h4>;
    case 5:
      return <h5 className="mt-4 mb-1.5 text-sm font-semibold text-slate-800">{content}</h5>;
    default:
      return <h6 className="mt-4 mb-1.5 text-xs font-semibold uppercase text-slate-600">{content}</h6>;
  }
}

function renderCodeBlock(block: ParsedRichBlock, highlightedCode?: HighlightedCodeMap) {
  const code = block.code ?? "";
  const tokenLines = highlightedCode?.[block.blockId];

  return (
    <div className="my-4 overflow-hidden rounded-2xl border border-slate-800 bg-[#0d1117] shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/80 px-4 py-2 text-[11px] font-mono text-slate-400">
        <span className="uppercase">{block.language || "text"}</span>
        <span>{block.blockId}</span>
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
  className
}: RichContentRendererProps) {
  const blocks = parseMarkdownBlocks(markdown, serverBlocks);

  return (
    <div className={className ?? "space-y-3 text-slate-700"}>
      {blocks.map((block) => {
        let body: React.ReactNode = null;

        switch (block.blockType) {
          case "heading":
            body = renderHeading(block, apiBaseUrl);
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
              <figure className="my-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
                <img
                  src={safeSrc}
                  alt={block.alt ?? ""}
                  loading="lazy"
                  className="mx-auto max-h-[480px] rounded-xl object-contain"
                />
                {block.alt ? (
                  <figcaption className="mt-2 text-xs text-slate-500">{block.alt}</figcaption>
                ) : null}
              </figure>
            ) : (
              <div className="my-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                Hình ảnh bị chặn do URL không hợp lệ.
              </div>
            );
            break;
          }

          case "table":
            body = (
              <div className="my-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      {(block.headers ?? []).map((cell, idx) => (
                        <th key={idx} className="px-4 py-2.5">
                          <InlineMarkdown text={cell} apiBaseUrl={apiBaseUrl} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(block.rows ?? []).map((row, rowIdx) => (
                      <tr key={rowIdx} className="hover:bg-slate-50/70">
                        {row.map((cell, cellIdx) => (
                          <td key={cellIdx} className="px-4 py-2.5 text-slate-700">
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
              <blockquote className="my-4 rounded-r-xl border-l-4 border-indigo-500 bg-indigo-50/60 px-4 py-3 text-sm italic text-slate-700">
                <InlineMarkdown text={block.raw} apiBaseUrl={apiBaseUrl} />
              </blockquote>
            );
            break;

          case "list":
            body = block.ordered ? (
              <ol className="my-3 list-decimal space-y-1.5 pl-6 text-base leading-relaxed">
                {(block.items ?? []).map((item, idx) => (
                  <li key={idx}>
                    <InlineMarkdown text={item} apiBaseUrl={apiBaseUrl} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul className="my-3 list-disc space-y-1.5 pl-6 text-base leading-relaxed">
                {(block.items ?? []).map((item, idx) => (
                  <li key={idx}>
                    <InlineMarkdown text={item} apiBaseUrl={apiBaseUrl} />
                  </li>
                ))}
              </ul>
            );
            break;

          case "hr":
            body = <hr className="my-6 border-slate-200" />;
            break;

          case "paragraph":
          default:
            body = (
              <p className="text-base leading-7 text-slate-700">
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
