"use client";

import { ArticleEditorForm } from "@/components/studio/ArticleEditorForm";
import { StudioShell } from "@/components/studio/StudioShell";

export default function NewArticlePage() {
  return (
    <StudioShell
      title="Soạn Bài Viết Mới"
      subtitle="Hỗ trợ soạn thảo trực quan, mã nguồn Markdown, tải tệp đính kèm và xem trước nội dung."
    >
      <ArticleEditorForm mode="create" />
    </StudioShell>
  );
}
