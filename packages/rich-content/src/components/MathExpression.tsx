import katex from "katex";

export interface MathExpressionProps {
  expression: string;
  displayMode?: boolean;
}

/**
 * Kết xuất biểu thức Toán học LaTeX qua KaTeX với `trust: false` (chống XSS qua macro LaTeX).
 */
export function MathExpression({ expression, displayMode = false }: MathExpressionProps) {
  const html = katex.renderToString(expression, {
    displayMode,
    throwOnError: false,
    trust: false,
    strict: "ignore"
  });

  if (displayMode) {
    return (
      <div
        className="my-5 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-5 py-4 text-center text-[var(--text-primary)]"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className="inline-block align-middle text-[var(--text-primary)]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
