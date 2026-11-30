"use client";

import { useEffect, useId, useState } from "react";

export interface MermaidDiagramProps {
  code: string;
  blockId: string;
}

function readDocumentDark(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.documentElement.classList.contains("dark");
}

/**
 * Kết xuất sơ đồ Mermaid trên trình duyệt với chế độ bảo mật nghiêm ngặt `securityLevel: 'strict'`
 * và tự động thích ứng bảng màu theo Light/Dark theme.
 */
export function MermaidDiagram({ code, blockId }: MermaidDiagramProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);

  useEffect(() => {
    setIsDark(readDocumentDark());
    const observer = new MutationObserver(() => {
      setIsDark(readDocumentDark());
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;

    async function renderDiagram() {
      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: isDark ? "dark" : "neutral"
        });

        const cleanId = `mermaid_${blockId}_${reactId}_${isDark ? "d" : "l"}`.replace(
          /[^a-zA-Z0-9_-]/g,
          "_"
        );
        const rendered = await mermaid.render(cleanId, code.trim());
        if (active) {
          setSvgMarkup(rendered.svg);
          setErrorMsg(null);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Không thể kết xuất sơ đồ Mermaid.");
        }
      }
    }

    void renderDiagram();
    return () => {
      active = false;
    };
  }, [code, blockId, reactId, isDark]);

  if (errorMsg) {
    return (
      <div className="my-5 rounded-xl border border-amber-300/70 bg-amber-50 p-4 dark:border-amber-700/60 dark:bg-amber-950/40">
        <p className="mb-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
          Lỗi cú pháp sơ đồ Mermaid: {errorMsg}
        </p>
        <pre className="overflow-x-auto rounded-lg bg-[#0b0f14] p-3 font-mono text-xs text-slate-100">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <div className="my-5 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div className="mb-3 flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
        <span>Sơ đồ Mermaid</span>
        <span className="font-mono">strict</span>
      </div>
      {svgMarkup ? (
        <div
          className="flex justify-center [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div className="flex h-28 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
          Đang dựng sơ đồ...
        </div>
      )}
    </div>
  );
}
