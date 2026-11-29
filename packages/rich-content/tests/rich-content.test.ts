import type { ArticleBlockDto } from "@ecosystem/contracts";
import katex from "katex";
import { describe, expect, it } from "vitest";
import {
  SANDBOX_CSP,
  buildSandboxedSrcDoc,
  extractTableOfContents,
  parseMarkdownBlocks,
  sanitizeUrl
} from "../src";
import { highlightCodeBlocks } from "../src/server";

describe("@ecosystem/rich-content", () => {
  it("parses Markdown into semantic blocks with deterministic data-block-id", () => {
    const md = [
      "# Kiến Trúc Clean Architecture",
      "",
      "Đoạn văn giới thiệu với **in đậm** và `inline code`.",
      "",
      "```csharp",
      "public record UserDto(Guid Id, string Username);",
      "```",
      "",
      "```mermaid",
      "graph TD; A-->B;",
      "```",
      "",
      "```sandbox",
      "<button>Run</button>",
      "```",
      "",
      "$$E = mc^2$$"
    ].join("\n");

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.blockType)).toEqual([
      "heading",
      "paragraph",
      "code",
      "code:mermaid",
      "code:sandbox",
      "math"
    ]);
    expect(blocks[0]?.blockId).toMatch(/^blk_heading_001_/);
    expect(blocks[3]?.blockId).toMatch(/^blk_code_mermaid_004_/);

    const toc = extractTableOfContents(blocks);
    expect(toc).toEqual([
      {
        blockId: blocks[0]!.blockId,
        level: 1,
        text: "Kiến Trúc Clean Architecture"
      }
    ]);
  });

  it("aligns data-block-id with Backend ArticleBlockDto when serverBlocks are provided", () => {
    const md = "# Title\n\nBody text.";
    const serverBlocks: ArticleBlockDto[] = [
      {
        blockId: "blk_heading_001_deadbeef",
        blockType: "heading",
        sequenceOrder: 1,
        contentPreview: "# Title"
      },
      {
        blockId: "blk_paragraph_002_cafebabe",
        blockType: "paragraph",
        sequenceOrder: 2,
        contentPreview: "Body text."
      }
    ];

    const blocks = parseMarkdownBlocks(md, serverBlocks);
    expect(blocks[0]?.blockId).toBe("blk_heading_001_deadbeef");
    expect(blocks[1]?.blockId).toBe("blk_paragraph_002_cafebabe");
  });

  it("blocks XSS protocols in sanitizeUrl and resolves relative /api/v1/files URLs", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("  JaVaScRiPt:alert(document.cookie)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeUrl("https://ecosystem.vn/docs")).toBe("https://ecosystem.vn/docs");
    expect(sanitizeUrl("/api/v1/files/diagram.png", "http://localhost:5086/")).toBe(
      "http://localhost:5086/api/v1/files/diagram.png"
    );
  });

  it("injects strict default-src 'none' CSP meta into SandboxedIframe srcDoc", () => {
    const srcDoc = buildSandboxedSrcDoc("<h1>Hi</h1><script>console.log(1)</script>");
    expect(srcDoc).toContain(SANDBOX_CSP);
    expect(srcDoc).toContain("default-src 'none'");
    expect(srcDoc).toContain("<h1>Hi</h1>");
  });

  it("tokenizes C# and unknown languages safely on server with Shiki", async () => {
    const blocks = parseMarkdownBlocks(
      "```cs\nvar x = 42;\n```\n\n```nonexistent_lang_xyz\nplain\n```"
    );
    const map = await highlightCodeBlocks(blocks);

    const csharpTokens = map[blocks[0]!.blockId];
    const fallbackTokens = map[blocks[1]!.blockId];

    expect(csharpTokens).toBeDefined();
    expect(csharpTokens![0]!.map((t) => t.content).join("")).toBe("var x = 42;");
    expect(fallbackTokens).toEqual([[{ content: "plain" }]]);
  });

  it("renders KaTeX math safely with trust: false without throwing on invalid input", () => {
    const valid = katex.renderToString("x^2 + y^2 = z^2", {
      throwOnError: false,
      trust: false
    });
    expect(valid).toContain("katex");

    const malformed = katex.renderToString("\\invalidcommand{abc", {
      throwOnError: false,
      trust: false
    });
    expect(typeof malformed).toBe("string");
  });
});
