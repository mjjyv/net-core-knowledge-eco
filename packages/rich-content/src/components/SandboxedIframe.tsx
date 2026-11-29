"use client";

import { useState } from "react";

export const SANDBOX_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:;";

/**
 * Đóng gói mã HTML/CSS/JS vào tài liệu HTML cô lập hoàn toàn với CSP strict (`default-src 'none'`).
 */
export function buildSandboxedSrcDoc(code: string): string {
  const normalized = code.trim();
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}" />`;
  const baseStyles =
    "<style>body{margin:0;padding:16px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;background:#ffffff;}</style>";

  if (/<html[\s>]/i.test(normalized)) {
    if (/<head[\s>]/i.test(normalized)) {
      return normalized.replace(/<head([^>]*)>/i, `<head$1>${cspMeta}${baseStyles}`);
    }
    return normalized.replace(/<html([^>]*)>/i, `<html$1><head>${cspMeta}${baseStyles}</head>`);
  }

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
${cspMeta}
${baseStyles}
</head>
<body>
${normalized}
</body>
</html>`;
}

export interface SandboxedIframeProps {
  code: string;
  title?: string;
  heightPx?: number;
}

/**
 * Hộp cát cô lập mã động `<iframe sandbox="allow-scripts">` kèm CSP `default-src 'none'`.
 * Không cấp `allow-same-origin` để chặn truy xuất cookies/localStorage/DOM của Web Portal.
 */
export function SandboxedIframe({
  code,
  title = "Interactive Code Sandbox",
  heightPx = 280
}: SandboxedIframeProps) {
  const [showSource, setShowSource] = useState(false);
  const srcDoc = buildSandboxedSrcDoc(code);

  return (
    <div className="my-4 overflow-hidden rounded-2xl border border-indigo-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-indigo-100 bg-indigo-50/70 px-4 py-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-indigo-900">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          <span>Sandbox · CSP Strict (allow-scripts only)</span>
        </div>
        <button
          type="button"
          onClick={() => setShowSource((prev) => !prev)}
          className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
        >
          {showSource ? "Xem kết quả chạy" : "Xem mã nguồn"}
        </button>
      </div>

      {showSource ? (
        <pre className="max-h-80 overflow-x-auto bg-slate-900 p-4 font-mono text-xs text-slate-100">
          <code>{code}</code>
        </pre>
      ) : (
        <iframe
          title={title}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          style={{ height: `${heightPx}px` }}
          className="w-full border-0 bg-white"
        />
      )}
    </div>
  );
}
