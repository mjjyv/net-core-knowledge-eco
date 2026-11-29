"use client";

import { ArticleEditorForm } from "@/components/studio/ArticleEditorForm";
import { StudioShell } from "@/components/studio/StudioShell";

export default function NewArticlePage() {
  return (
    <StudioShell
      title="Soạn Bài Viết Tri Thức Mới"
      subtitle="Hỗ trợ trình soạn thảo TipTap WYSIWYG, Markdown Source, tải tệp đính kèm và xem trước AST."
    >
      <ArticleEditorForm mode="create" />
    </StudioShell>
  );
}
