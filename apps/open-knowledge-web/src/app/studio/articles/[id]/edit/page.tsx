"use client";

import { useParams } from "next/navigation";
import { ArticleEditorForm } from "@/components/studio/ArticleEditorForm";
import { StudioShell } from "@/components/studio/StudioShell";

export default function EditArticlePage() {
  const params = useParams<{ id: string }>();
  const articleId = params?.id;

  return (
    <StudioShell
      title="Chỉnh Sửa Bài Viết"
      subtitle="Cập nhật nội dung và bảo vệ nhất quán dữ liệu bằng ConcurrencyToken (Optimistic Concurrency)."
    >
      <ArticleEditorForm mode="edit" articleId={articleId} />
    </StudioShell>
  );
}
