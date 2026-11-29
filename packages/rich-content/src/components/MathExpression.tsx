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
        className="my-4 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/70 px-5 py-4 text-center"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return <span className="inline-block align-middle" dangerouslySetInnerHTML={{ __html: html }} />;
}
