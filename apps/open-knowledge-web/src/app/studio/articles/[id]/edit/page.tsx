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
      subtitle="Cập nhật nội dung, thẻ phân loại và trạng thái xuất bản của tài liệu."
    >
      <ArticleEditorForm mode="edit" articleId={articleId} />
    </StudioShell>
  );
}
