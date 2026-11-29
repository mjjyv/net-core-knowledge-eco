import type { ParsedWikiLink, VaultNoteRecord, WikiLinkEdgeRecord } from "./types";

const FENCED_CODE_RE = /```[\s\S]*?```/g;
const INLINE_CODE_RE = /`[^`\n]+`/g;
const WIKILINK_RE = /\[\[([^\]\n]+)\]\]/g;

/**
 * Chuẩn hóa khóa định danh ghi chú (bỏ dấu tiếng Việt, thường hóa, nối bằng gạch ngang)
 * để [[Clean Architecture]] khớp với ghi chú có tiêu đề hoặc slug tương ứng.
 */
export function normalizeNoteKey(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildContextSnippet(text: string, index: number, matchLen: number): string {
  const start = Math.max(0, index - 40);
  const end = Math.min(text.length, index + matchLen + 60);
  const prefix = start > 0 ? "..." : "";
  const suffix = end < text.length ? "..." : "";
  return `${prefix}${text.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
}

/**
 * Bóc tách toàn bộ [[Target]], [[Target|Alias]], [[Target#Heading|Alias]] từ Markdown,
 * tự động bỏ qua nội dung bên trong fenced code block và inline code.
 */
export function extractWikiLinks(markdown: string): ParsedWikiLink[] {
  if (!markdown) {
    return [];
  }

  const sanitized = markdown
    .replace(FENCED_CODE_RE, (m) => " ".repeat(m.length))
    .replace(INLINE_CODE_RE, (m) => " ".repeat(m.length));

  const seen = new Set<string>();
  const results: ParsedWikiLink[] = [];

  for (const match of sanitized.matchAll(WIKILINK_RE)) {
    const rawInner = (match[1] ?? "").trim();
    if (!rawInner) {
      continue;
    }

    const pipeIndex = rawInner.indexOf("|");
    const targetWithHeading = (pipeIndex >= 0 ? rawInner.slice(0, pipeIndex) : rawInner).trim();
    const alias = pipeIndex >= 0 ? rawInner.slice(pipeIndex + 1).trim() : undefined;

    const hashIndex = targetWithHeading.indexOf("#");
    const target = (hashIndex >= 0 ? targetWithHeading.slice(0, hashIndex) : targetWithHeading).trim();
    const heading = hashIndex >= 0 ? targetWithHeading.slice(hashIndex + 1).trim() : undefined;

    const targetNormalized = normalizeNoteKey(target);
    if (!targetNormalized || seen.has(targetNormalized)) {
      continue;
    }

    seen.add(targetNormalized);
    results.push({
      raw: match[0],
      target,
      targetNormalized,
      alias: alias || undefined,
      heading: heading || undefined,
      contextSnippet: buildContextSnippet(markdown, match.index ?? 0, match[0].length)
    });
  }

  return results;
}

/**
 * Truy vấn danh sách Backlinks (liên kết ngược) trỏ tới targetNote từ đồ thị WikiLinkEdgeRecord.
 */
export function resolveBacklinks(
  targetNote: VaultNoteRecord,
  allEdges: WikiLinkEdgeRecord[]
): WikiLinkEdgeRecord[] {
  const titleKey = normalizeNoteKey(targetNote.title);
  const slugKey = normalizeNoteKey(targetNote.slug);

  return allEdges.filter(
    (edge) =>
      edge.sourceNoteId !== targetNote.id &&
      (edge.targetNormalized === titleKey || edge.targetNormalized === slugKey)
  );
}
