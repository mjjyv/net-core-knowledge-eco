"use client";

import { RichContentRenderer } from "@ecosystem/rich-content";
import { Code2, ShieldCheck } from "lucide-react";
import { useState } from "react";

const PRESETS: Array<{ id: string; label: string; markdown: string }> = [
  {
    id: "all",
    label: "Tổng hợp (Toán + Sơ đồ + XSS)",
    markdown: `# Rich Content & Security Sandbox Demo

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
  <button id="btn" style="padding:8px 14px;border-radius:8px;border:none;background:#0f766e;color:#fff;cursor:pointer;">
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
`
  },
  {
    id: "math",
    label: "Công thức Toán LaTeX",
    markdown: `# Chuỗi Taylor & Tích Phân Suy Rộng

Khai triển Maclaurin cho hàm mũ:

$$
e^x = \\sum_{n=0}^{\\infty} \\frac{x^n}{n!} = 1 + x + \\frac{x^2}{2!} + \\frac{x^3}{3!} + \\dots
$$

Định lý cơ bản đại số tuyến tính: $A = U \\Sigma V^T$.`
  },
  {
    id: "mermaid",
    label: "Sơ đồ Kiến trúc Mermaid",
    markdown: `# Luồng Đồng Bộ Lớp Học Thời Gian Thực

\`\`\`mermaid
sequenceDiagram
  participant HS as Học viên
  participant Hub as ClassroomHub
  participant GV as Giảng viên
  GV->>Hub: UpdateSpotlight(BlockId)
  Hub-->>HS: SpotlightUpdated(BlockId)
\`\`\``
  }
];

export default function PlaygroundPage() {
  const [markdown, setMarkdown] = useState(PRESETS[0]!.markdown);
  const [activePreset, setActivePreset] = useState(PRESETS[0]!.id);

  return (
    <div className="min-h-full bg-[var(--bg-canvas)]">
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:px-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              <Code2 className="h-3.5 w-3.5" />
              Trình thử nghiệm Markdown &amp; Toán học
            </span>
            <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Biên Dịch Markdown AST, KaTeX, Mermaid &amp; Sandbox CSP
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setActivePreset(preset.id);
                  setMarkdown(preset.markdown);
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  activePreset === preset.id
                    ? "bg-[var(--accent-primary)] font-semibold text-[var(--accent-on-primary)]"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {preset.label}
              </button>
            ))}

            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/70 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Chế độ an toàn CSP Strict</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 lg:h-[calc(100vh-240px)] lg:min-h-[520px]">
            <label
              htmlFor="playground-md"
              className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              Mã nguồn Markdown
            </label>
            <textarea
              id="playground-md"
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              rows={20}
              className="w-full flex-1 resize-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-code)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </section>

          <section className="flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:h-[calc(100vh-240px)] lg:min-h-[520px]">
            <p className="mb-3 border-b border-[var(--border-hairline)] pb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Kết quả hiển thị trực tiếp
            </p>
            <div className="flex-1 overflow-y-auto pr-1">
              <RichContentRenderer markdown={markdown} downgradeH1 />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
