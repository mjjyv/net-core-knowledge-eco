import type { VaultNoteRecord, VaultSearchResult } from "./types";

/**
 * Chuẩn hóa chuỗi tìm kiếm (bỏ dấu tiếng Việt, chữ thường) phục vụ Client Full-Text Search.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function extractMatchSnippet(markdown: string, tokens: string[]): string {
  const normalizedBody = normalizeSearchText(markdown);
  let firstIndex = -1;

  for (const token of tokens) {
    const idx = normalizedBody.indexOf(token);
    if (idx >= 0 && (firstIndex === -1 || idx < firstIndex)) {
      firstIndex = idx;
    }
  }

  if (firstIndex < 0) {
    return markdown.slice(0, 140).replace(/\s+/g, " ").trim();
  }

  const start = Math.max(0, firstIndex - 45);
  const end = Math.min(markdown.length, firstIndex + 115);
  const prefix = start > 0 ? "..." : "";
  const suffix = end < markdown.length ? "..." : "";
  return `${prefix}${markdown.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
}

/**
 * Tìm kiếm toàn văn phía trình duyệt trên IndexedDB Vault (không cần mạng / không gọi API).
 */
export function searchVaultNotes(
  notes: VaultNoteRecord[],
  query: string
): VaultSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return [...notes]
      .sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))
      .map((note) => ({
        note,
        score: 1,
        snippet: note.markdownContent.slice(0, 120).replace(/\s+/g, " ").trim()
      }));
  }

  const tokens = normalizeSearchText(trimmed)
    .split(/\s+/)
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return [];
  }

  const results: VaultSearchResult[] = [];

  for (const note of notes) {
    const normTitle = normalizeSearchText(note.title);
    const normSlug = normalizeSearchText(note.slug);
    const normTags = note.tags.map(normalizeSearchText).join(" ");
    const normBody = normalizeSearchText(note.markdownContent);

    let score = 0;
    let matchedTokenCount = 0;

    for (const token of tokens) {
      let tokenMatched = false;
      if (normTitle.includes(token)) {
        score += 10;
        tokenMatched = true;
      }
      if (normTags.includes(token)) {
        score += 6;
        tokenMatched = true;
      }
      if (normSlug.includes(token)) {
        score += 5;
        tokenMatched = true;
      }
      if (normBody.includes(token)) {
        score += 2;
        tokenMatched = true;
      }
      if (tokenMatched) {
        matchedTokenCount++;
      }
    }

    if (matchedTokenCount > 0) {
      results.push({
        note,
        score: score + matchedTokenCount * 3,
        snippet: extractMatchSnippet(note.markdownContent, tokens)
      });
    }
  }

  return results.sort(
    (a, b) => b.score - a.score || b.note.updatedAtUtc.localeCompare(a.note.updatedAtUtc)
  );
}
