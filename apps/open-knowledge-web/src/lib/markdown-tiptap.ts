import { parseMarkdownBlocks } from "@ecosystem/rich-content";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineToHtml(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
}

function resolveMediaSrc(src: string, apiBaseUrl?: string): string {
  const trimmed = src.trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed.startsWith("/api/") && apiBaseUrl) {
    return `${apiBaseUrl.replace(/\/+$/, "")}${trimmed}`;
  }
  return trimmed;
}

/**
 * Chuyển đổi Markdown sang HTML tương thích TipTap khi mở chế độ soạn thảo WYSIWYG.
 */
export function markdownToTipTapHtml(markdown: string, apiBaseUrl?: string): string {
  const blocks = parseMarkdownBlocks(markdown);
  if (blocks.length === 0) {
    return "<p></p>";
  }

  return blocks
    .map((block) => {
      switch (block.blockType) {
        case "heading": {
          const level = Math.min(6, Math.max(1, block.level ?? 1));
          return `<h${level}>${formatInlineToHtml(block.raw)}</h${level}>`;
        }
        case "code":
        case "code:mermaid":
        case "code:sandbox": {
          const langClass = block.language ? ` class="language-${escapeHtml(block.language)}"` : "";
          return `<pre><code${langClass}>${escapeHtml(block.code ?? "")}</code></pre>`;
        }
        case "math":
          return `<pre><code class="language-math">${escapeHtml(block.code ?? "")}</code></pre>`;
        case "blockquote":
          return `<blockquote><p>${formatInlineToHtml(block.raw)}</p></blockquote>`;
        case "list": {
          const tag = block.ordered ? "ol" : "ul";
          const items = (block.items ?? []).map((item) => `<li><p>${formatInlineToHtml(item)}</p></li>`).join("");
          return `<${tag}>${items}</${tag}>`;
        }
        case "hr":
          return "<hr />";
        case "image": {
          const rawSrc = block.src ?? "";
          const resolvedSrc = resolveMediaSrc(rawSrc, apiBaseUrl);
          return `<img src="${escapeHtml(resolvedSrc)}" alt="${escapeHtml(block.alt ?? "")}" data-raw-src="${escapeHtml(rawSrc)}" />`;
        }
        default:
          return `<p>${formatInlineToHtml(block.raw)}</p>`;
      }
    })
    .join("");
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

function htmlNodeToMarkdown(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const childrenText = () => Array.from(el.childNodes).map(htmlNodeToMarkdown).join("");

  switch (tag) {
    case "h1":
      return `# ${childrenText().trim()}\n\n`;
    case "h2":
      return `## ${childrenText().trim()}\n\n`;
    case "h3":
      return `### ${childrenText().trim()}\n\n`;
    case "h4":
      return `#### ${childrenText().trim()}\n\n`;
    case "h5":
      return `##### ${childrenText().trim()}\n\n`;
    case "h6":
      return `###### ${childrenText().trim()}\n\n`;
    case "strong":
    case "b":
      return `**${childrenText()}**`;
    case "em":
    case "i":
      return `*${childrenText()}*`;
    case "code":
      if (el.parentElement?.tagName.toLowerCase() === "pre") {
        return el.textContent ?? "";
      }
      return `\`${el.textContent ?? ""}\``;
    case "pre": {
      const codeEl = el.querySelector("code");
      const classAttr = codeEl?.getAttribute("class") ?? "";
      const langMatch = /language-([a-zA-Z0-9_-]+)/.exec(classAttr);
      const lang = langMatch?.[1] ?? "";
      const codeBody = decodeEntities(codeEl?.textContent ?? el.textContent ?? "").replace(/\n+$/, "");
      if (lang === "math") {
        return `$$\n${codeBody}\n$$\n\n`;
      }
      return `\`\`\`${lang}\n${codeBody}\n\`\`\`\n\n`;
    }
    case "blockquote": {
      const lines = childrenText()
        .trim()
        .split("\n")
        .filter((l) => l.trim().length > 0)
        .map((l) => `> ${l.trim()}`);
      return `${lines.join("\n")}\n\n`;
    }
    case "ul": {
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === "li")
        .map((li) => `- ${htmlNodeToMarkdown(li).trim()}`);
      return `${items.join("\n")}\n\n`;
    }
    case "ol": {
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === "li")
        .map((li, idx) => `${idx + 1}. ${htmlNodeToMarkdown(li).trim()}`);
      return `${items.join("\n")}\n\n`;
    }
    case "li":
      return childrenText()
        .replace(/\n{2,}/g, " ")
        .trim();
    case "img": {
      const alt = el.getAttribute("alt") ?? "";
      const src = el.getAttribute("data-raw-src") || el.getAttribute("src") || "";
      return src ? `![${alt}](${src})\n\n` : "";
    }
    case "hr":
      return "---\n\n";
    case "br":
      return "\n";
    case "p": {
      const inner = childrenText().trim();
      return inner ? `${inner}\n\n` : "";
    }
    default:
      return childrenText();
  }
}

/**
 * Chuyển đổi HTML từ TipTap Editor trở lại Markdown chuẩn hóa cho Backend API.
 */
export function tipTapHtmlToMarkdown(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html;
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const md = Array.from(doc.body.childNodes).map(htmlNodeToMarkdown).join("");
  return md.replace(/\n{3,}/g, "\n\n").trim();
}
