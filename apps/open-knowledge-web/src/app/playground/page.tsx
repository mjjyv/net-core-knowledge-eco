"use client";

import { RichContentRenderer } from "@ecosystem/rich-content";
import { Code2, ShieldAlert } from "lucide-react";
import { useState } from "react";

const SAMPLE_MARKDOWN = `# Rich Content & Security Sandbox Demo

Công thức toán học inline $E = mc^2$ và định lý hội tụ khối:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}
$$

## 1. Kiểm Chứng Chống XSS (Tự Động Vô Hiệu Hóa)

Thẻ HTML thô bị escape hoàn toàn: <script>alert("XSS")</script>

Liên kết độc hại bị chặn tự động: [Bấm thử XSS](javascript:alert(1))

## 2. Sơ Đồ Mermaid (securityLevel: strict)

\`\`\`mermaid
flowchart LR
  Markdown["Markdown AST"] --> Blocks["data-block-id"]
  Blocks --> KaTeX["KaTeX (trust: false)"]
  Blocks --> Sandbox["Iframe (allow-scripts + CSP none)"]
\`\`\`

## 3. Hộp Cát Cô Lập (Sandboxed Iframe)

\`\`\`sandbox
<div style="display:flex;align-items:center;gap:12px;">
  <button id="btn" style="padding:8px 14px;border-radius:8px;border:none;background:#4f46e5;color:#fff;cursor:pointer;">
    Tăng bộ đếm trong Sandbox
  </button>
  <span id="out" style="font-weight:600;">Count: 0</span>
</div>
<script>
  let count = 0;
  document.getElementById("btn").addEventListener("click", () => {
    count += 1;
    let parentBlocked = false;
    try { void window.parent.document; } catch { parentBlocked = true; }
    document.getElementById("out").textContent = "Count: " + count + " (parent blocked: " + parentBlocked + ")";
  });
</script>
\`\`\`
`;

export default function PlaygroundPage() {
  const [markdown, setMarkdown] = useState(SAMPLE_MARKDOWN);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Code2 className="h-4 w-4" />
            @ecosystem/rich-content · Phase 19 Playground
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Biên Dịch Markdown AST, KaTeX, Mermaid &amp; Sandbox CSP
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Zero raw HTML injection · Sandbox `default-src &apos;none&apos;`
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <label htmlFor="playground-md" className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            Markdown Input
          </label>
          <textarea
            id="playground-md"
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            rows={24}
            className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="mb-4 text-xs font-bold uppercase tracking-wide text-slate-500">
            AST Preview (kèm thuộc tính data-block-id)
          </p>
          <RichContentRenderer markdown={markdown} />
        </section>
      </div>
    </div>
  );
}
