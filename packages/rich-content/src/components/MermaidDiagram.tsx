"use client";

import { useEffect, useId, useState } from "react";

export interface MermaidDiagramProps {
  code: string;
  blockId: string;
}

/**
 * Kết xuất sơ đồ Mermaid trên trình duyệt với chế độ bảo mật nghiêm ngặt `securityLevel: 'strict'`.
 */
export function MermaidDiagram({ code, blockId }: MermaidDiagramProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function renderDiagram() {
      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "neutral"
        });

        const cleanId = `mermaid_${blockId}_${reactId}`.replace(/[^a-zA-Z0-9_-]/g, "_");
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
  }, [code, blockId, reactId]);

  if (errorMsg) {
    return (
      <div className="my-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <p className="mb-2 text-xs font-semibold text-amber-800">
          Lỗi cú pháp sơ đồ Mermaid: {errorMsg}
        </p>
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <div className="my-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
        <span>Mermaid Diagram</span>
        <span>securityLevel: strict</span>
      </div>
      {svgMarkup ? (
        <div
          className="flex justify-center [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div className="flex h-28 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
          Đang biên dịch sơ đồ Mermaid...
        </div>
      )}
    </div>
  );
}
