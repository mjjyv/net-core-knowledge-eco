import type { ArticleResponseDto } from "@ecosystem/contracts";

export function formatVietnameseDate(isoDate?: string | null): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(parsed);
}

export function getAuthorInitials(authorName?: string | null): string {
  const clean = authorName?.trim();
  if (!clean) return "TE";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function formatRoleLabel(role?: string | null): string {
  switch (role?.toLowerCase()) {
    case "host":
      return "Quản trị & Tác giả";
    case "presenter":
      return "Giảng viên & Tác giả";
    case "audience":
      return "Thành viên";
    default:
      return "Tác giả";
  }
}

export function resolveArticleMetrics(
  article: Pick<
    ArticleResponseDto,
    "wordCount" | "hasMath" | "hasDiagrams" | "readingTimeMinutes"
  > & { markdownContent?: string }
) {
  const md = article.markdownContent ?? "";
  const wordCount =
    article.wordCount && article.wordCount > 0
      ? article.wordCount
      : md.trim()
        ? md.trim().split(/\s+/).length
        : Math.max(120, (article.readingTimeMinutes || 1) * 180);

  const hasMath =
    typeof article.hasMath === "boolean"
      ? article.hasMath
      : md.includes("$$") || /\$[^$\n]+\$/.test(md);

  const hasDiagrams =
    typeof article.hasDiagrams === "boolean"
      ? article.hasDiagrams
      : md.toLowerCase().includes("```mermaid");

  return { wordCount, hasMath, hasDiagrams };
}
