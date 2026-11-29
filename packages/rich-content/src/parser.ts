import type { ArticleBlockDto } from "@ecosystem/contracts";
import type { ParsedRichBlock, RichBlockType, TocHeadingItem } from "./types";

const SANDBOX_LANGUAGES = new Set(["sandbox", "playground", "html-sandbox", "live-html"]);
const STANDALONE_IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/;
const TABLE_SEPARATOR_RE = /^\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$|^\|?\s*:?-{3,}:?\s*\|?$/;
const ORDERED_LIST_RE = /^\d+\.\s+(.+)$/;
const UNORDERED_LIST_RE = /^[-*+]\s+(.+)$/;
const HR_RE = /^(?:---|\*\*\*|___)$/;

function fnv1aHex8(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function resolveBlockId(
  blockType: RichBlockType,
  seq: number,
  rawContent: string,
  serverBlocks?: ArticleBlockDto[]
): string {
  const serverMatch = serverBlocks?.[seq - 1];
  if (serverMatch?.blockId) {
    const serverType = serverMatch.blockType;
    const isCompatible =
      serverType === blockType ||
      (blockType === "code:sandbox" && serverType === "code") ||
      ((blockType === "blockquote" || blockType === "list" || blockType === "hr") &&
        serverType === "paragraph");
    if (isCompatible) {
      return serverMatch.blockId;
    }
  }

  const typePrefix = blockType.replace(/:/g, "_");
  const seqStr = String(seq).padStart(3, "0");
  const hash8 = fnv1aHex8(`${seq}:${blockType}:${rawContent.trim()}`);
  return `blk_${typePrefix}_${seqStr}_${hash8}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

/**
 * Bộ phân tích Markdown AST/Block xác định, khớp thứ tự khối và `data-block-id`
 * với `MarkdownBlockExtractor` phía Backend ASP.NET Core.
 */
export function parseMarkdownBlocks(
  markdown: string,
  serverBlocks?: ArticleBlockDto[]
): ParsedRichBlock[] {
  if (!markdown || !markdown.trim()) {
    return [];
  }

  const normalized = markdown.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const blocks: ParsedRichBlock[] = [];
  let seq = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Fenced Code / Mermaid / Sandbox Block (```...)
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      let blockType: RichBlockType = "code";
      if (lang === "mermaid") {
        blockType = "code:mermaid";
      } else if (SANDBOX_LANGUAGES.has(lang)) {
        blockType = "code:sandbox";
      }

      const rawLines = [line];
      const codeLines: string[] = [];
      i++;

      while (i < lines.length) {
        const cur = lines[i] ?? "";
        rawLines.push(cur);
        if (cur.trim().startsWith("```")) {
          i++;
          break;
        }
        codeLines.push(cur);
        i++;
      }

      seq++;
      const raw = rawLines.join("\n").trim();
      blocks.push({
        blockId: resolveBlockId(blockType, seq, raw, serverBlocks),
        blockType,
        sequenceOrder: seq,
        raw,
        language: lang || "text",
        code: codeLines.join("\n")
      });
      continue;
    }

    // 2. Display Math Block ($$ ... $$)
    if (trimmed.startsWith("$$")) {
      const rawLines = [line];
      const singleLine = trimmed.length > 4 && trimmed.endsWith("$$");
      let mathBody = "";

      if (singleLine) {
        mathBody = trimmed.slice(2, -2).trim();
        i++;
      } else {
        const bodyLines: string[] = [];
        const firstLineRest = trimmed.slice(2).trim();
        if (firstLineRest) {
          bodyLines.push(firstLineRest);
        }
        i++;
        while (i < lines.length) {
          const cur = lines[i] ?? "";
          rawLines.push(cur);
          if (cur.trim().endsWith("$$")) {
            const beforeClose = cur.trim().slice(0, -2).trim();
            if (beforeClose) {
              bodyLines.push(beforeClose);
            }
            i++;
            break;
          }
          bodyLines.push(cur);
          i++;
        }
        mathBody = bodyLines.join("\n").trim();
      }

      seq++;
      const raw = rawLines.join("\n").trim();
      blocks.push({
        blockId: resolveBlockId("math", seq, raw, serverBlocks),
        blockType: "math",
        sequenceOrder: seq,
        raw,
        code: mathBody
      });
      continue;
    }

    // 3. Heading (# .. ######)
    if (trimmed.startsWith("#")) {
      const headingMatch = /^(#{1,6})\s*(.+)$/.exec(trimmed);
      const level = headingMatch?.[1]?.length ?? 1;
      const text = headingMatch?.[2]?.trim() ?? trimmed.replace(/^#+/, "").trim();
      seq++;
      blocks.push({
        blockId: resolveBlockId("heading", seq, trimmed, serverBlocks),
        blockType: "heading",
        sequenceOrder: seq,
        raw: text,
        level
      });
      i++;
      continue;
    }

    // 4. Standalone Image (![alt](url))
    if (trimmed.startsWith("![")) {
      const imgMatch = STANDALONE_IMAGE_RE.exec(trimmed);
      seq++;
      blocks.push({
        blockId: resolveBlockId("image", seq, trimmed, serverBlocks),
        blockType: "image",
        sequenceOrder: seq,
        raw: trimmed,
        alt: imgMatch?.[1] ?? "",
        src: imgMatch?.[2] ?? ""
      });
      i++;
      continue;
    }

    // 5. Markdown Table (| ... |)
    if (trimmed.startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        tableLines.push((lines[i] ?? "").trim());
        i++;
      }

      const headers = tableLines[0] ? splitTableRow(tableLines[0]) : [];
      let rowStartIndex = 1;
      if (tableLines[1] && TABLE_SEPARATOR_RE.test(tableLines[1])) {
        rowStartIndex = 2;
      }
      const rows = tableLines.slice(rowStartIndex).map(splitTableRow);

      seq++;
      const raw = tableLines.join("\n");
      blocks.push({
        blockId: resolveBlockId("table", seq, raw, serverBlocks),
        blockType: "table",
        sequenceOrder: seq,
        raw,
        headers,
        rows
      });
      continue;
    }

    // 6. Horizontal Rule
    if (HR_RE.test(trimmed)) {
      seq++;
      blocks.push({
        blockId: resolveBlockId("hr", seq, trimmed, serverBlocks),
        blockType: "hr",
        sequenceOrder: seq,
        raw: trimmed
      });
      i++;
      continue;
    }

    // 7. Blockquote (> ...)
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      const rawLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        const cur = (lines[i] ?? "").trim();
        rawLines.push(cur);
        quoteLines.push(cur.replace(/^>\s?/, ""));
        i++;
      }
      seq++;
      const raw = rawLines.join("\n");
      blocks.push({
        blockId: resolveBlockId("blockquote", seq, raw, serverBlocks),
        blockType: "blockquote",
        sequenceOrder: seq,
        raw: quoteLines.join(" ")
      });
      continue;
    }

    // 8. List (ordered or unordered)
    if (UNORDERED_LIST_RE.test(trimmed) || ORDERED_LIST_RE.test(trimmed)) {
      const ordered = ORDERED_LIST_RE.test(trimmed);
      const items: string[] = [];
      const rawLines: string[] = [];

      while (i < lines.length) {
        const cur = (lines[i] ?? "").trim();
        const match = ordered ? ORDERED_LIST_RE.exec(cur) : UNORDERED_LIST_RE.exec(cur);
        if (!match) {
          break;
        }
        rawLines.push(cur);
        items.push(match[1]?.trim() ?? "");
        i++;
      }

      seq++;
      const raw = rawLines.join("\n");
      blocks.push({
        blockId: resolveBlockId("list", seq, raw, serverBlocks),
        blockType: "list",
        sequenceOrder: seq,
        raw,
        ordered,
        items
      });
      continue;
    }

    // 9. Standard Paragraph
    const pLines: string[] = [];
    while (i < lines.length) {
      const cur = (lines[i] ?? "").trim();
      if (
        !cur ||
        cur.startsWith("#") ||
        cur.startsWith("```") ||
        cur.startsWith("$$") ||
        cur.startsWith("![") ||
        cur.startsWith("|") ||
        cur.startsWith(">") ||
        HR_RE.test(cur) ||
        UNORDERED_LIST_RE.test(cur) ||
        ORDERED_LIST_RE.test(cur)
      ) {
        break;
      }
      pLines.push(cur);
      i++;
    }

    seq++;
    const raw = pLines.join(" ");
    blocks.push({
      blockId: resolveBlockId("paragraph", seq, raw, serverBlocks),
      blockType: "paragraph",
      sequenceOrder: seq,
      raw
    });
  }

  return blocks;
}

/**
 * Lọc URL an toàn (chống XSS javascript:/vbscript:/data:text/html) và tự động nối apiBaseUrl
 * cho đường dẫn tài nguyên nội bộ `/api/v1/files/...` hoặc `/uploads/...`.
 */
export function sanitizeUrl(rawUrl: string, apiBaseUrl?: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  const normalizedSchemeCheck = trimmed.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
  if (
    normalizedSchemeCheck.startsWith("javascript:") ||
    normalizedSchemeCheck.startsWith("vbscript:") ||
    normalizedSchemeCheck.startsWith("data:text/html") ||
    normalizedSchemeCheck.startsWith("data:image/svg+xml")
  ) {
    return null;
  }

  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("data:image/png;") ||
    trimmed.startsWith("data:image/jpeg;") ||
    trimmed.startsWith("data:image/webp;")
  ) {
    return trimmed;
  }

  if (trimmed.startsWith("/")) {
    if (
      apiBaseUrl &&
      (trimmed.startsWith("/api/v1/files/") || trimmed.startsWith("/uploads/"))
    ) {
      return `${apiBaseUrl.replace(/\/+$/, "")}${trimmed}`;
    }
    return trimmed;
  }

  return null;
}

export function extractTableOfContents(blocks: ParsedRichBlock[]): TocHeadingItem[] {
  return blocks
    .filter((b) => b.blockType === "heading" && (b.level ?? 1) <= 3)
    .map((b) => ({
      blockId: b.blockId,
      level: b.level ?? 1,
      text: b.raw
    }));
}
