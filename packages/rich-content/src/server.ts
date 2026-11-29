import { codeToTokens } from "shiki";
import type { HighlightedCodeMap, HighlightedToken, ParsedRichBlock } from "./types";

const LANGUAGE_ALIASES: Record<string, string> = {
  cs: "csharp",
  "c#": "csharp",
  csharp: "csharp",
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  yml: "yaml",
  md: "markdown",
  dockerfile: "docker"
};

function normalizeLanguage(lang?: string): string {
  const key = (lang ?? "text").trim().toLowerCase();
  if (!key) {
    return "text";
  }
  return LANGUAGE_ALIASES[key] ?? key;
}

function toPlainTokens(code: string): HighlightedToken[][] {
  return code.split("\n").map((line) => [{ content: line }]);
}

/**
 * Tô màu cú pháp khối mã trên Server (Node/SSR) bằng Shiki `codeToTokens`.
 * Trả về mảng token thuần để React render `<span>` an toàn (không dùng raw HTML, không đưa Shiki ra client bundle).
 */
export async function highlightCodeBlocks(
  blocks: ParsedRichBlock[]
): Promise<HighlightedCodeMap> {
  const result: HighlightedCodeMap = {};
  const codeBlocks = blocks.filter((b) => b.blockType === "code" && typeof b.code === "string");

  await Promise.all(
    codeBlocks.map(async (block) => {
      const code = block.code ?? "";
      const lang = normalizeLanguage(block.language);

      try {
        const tokenized = await codeToTokens(code, {
          lang: lang as Parameters<typeof codeToTokens>[1]["lang"],
          theme: "github-dark"
        });

        result[block.blockId] = tokenized.tokens.map((line) =>
          line.map((token) => ({
            content: token.content,
            color: token.color,
            fontStyle: token.fontStyle
          }))
        );
      } catch {
        result[block.blockId] = toPlainTokens(code);
      }
    })
  );

  return result;
}
