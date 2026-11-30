"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { RichContentRenderer } from "@ecosystem/rich-content";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Eye,
  FileCode2,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { webApiClient } from "@/lib/client-api";
import { markdownToTipTapHtml, tipTapHtmlToMarkdown } from "@/lib/markdown-tiptap";

type EditorMode = "wysiwyg" | "markdown" | "preview";

export interface TipTapMarkdownEditorProps {
  value: string;
  onChange: (nextMarkdown: string) => void;
  /**
   * Định danh tài liệu đang mở; khi đổi note khác, editor lập tức đồng bộ nội dung mới.
   */
  documentKey?: string;
  defaultMode?: EditorMode;
}

export function TipTapMarkdownEditor({
  value,
  onChange,
  documentKey,
  defaultMode = "wysiwyg"
}: TipTapMarkdownEditorProps) {
  const [mode, setMode] = useState<EditorMode>(defaultMode);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const suppressUpdateRef = useRef(false);
  const lastEmittedRef = useRef(value);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: "Soạn nội dung tri thức tại đây..."
      })
    ],
    content: markdownToTipTapHtml(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "min-h-[380px] px-5 py-4 text-[15px] leading-relaxed text-[var(--text-primary)] outline-none max-w-none"
      }
    },
    onUpdate: ({ editor: activeEditor }) => {
      if (suppressUpdateRef.current) {
        return;
      }
      const nextMd = tipTapHtmlToMarkdown(activeEditor.getHTML());
      lastEmittedRef.current = nextMd;
      onChange(nextMd);
    }
  });

  useEffect(() => {
    if (!editor) {
      return;
    }

    if (value === lastEmittedRef.current && documentKey === undefined) {
      return;
    }

    const expectedHtml = markdownToTipTapHtml(value);
    if (editor.getHTML() !== expectedHtml) {
      suppressUpdateRef.current = true;
      editor.commands.setContent(expectedHtml, false);
      lastEmittedRef.current = value;
      suppressUpdateRef.current = false;
    }
  }, [editor, documentKey, value]);

  function switchMode(nextMode: EditorMode) {
    if (nextMode === "wysiwyg" && editor) {
      const convertedHtml = markdownToTipTapHtml(value);
      if (editor.getHTML() !== convertedHtml) {
        suppressUpdateRef.current = true;
        editor.commands.setContent(convertedHtml, false);
        lastEmittedRef.current = value;
        suppressUpdateRef.current = false;
      }
    }
    setMode(nextMode);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) {
      return;
    }

    setUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await webApiClient.files.upload(formData);
      const isImage = uploaded.contentType.startsWith("image/");
      const snippet = isImage
        ? `\n![${uploaded.originalFileName}](/api/v1/files/${uploaded.storedFileName})\n`
        : `\n[${uploaded.originalFileName}](/api/v1/files/${uploaded.storedFileName})\n`;

      const nextMd = `${value.trimEnd()}\n${snippet}`.trimStart();
      lastEmittedRef.current = nextMd;
      onChange(nextMd);
      if (mode === "wysiwyg" && editor) {
        suppressUpdateRef.current = true;
        editor.commands.setContent(markdownToTipTapHtml(nextMd), false);
        suppressUpdateRef.current = false;
      }
    } catch (err) {
      setUploadError(
        err instanceof EcosystemApiError ? err.message : "Không thể tải tệp lên kho lưu trữ."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      {/* Mode & Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => switchMode("wysiwyg")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "wysiwyg"
                ? "bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)] shadow-2xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Trực quan
          </button>
          <button
            type="button"
            onClick={() => switchMode("markdown")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "markdown"
                ? "bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)] shadow-2xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Markdown
          </button>
          <button
            type="button"
            onClick={() => switchMode("preview")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
              mode === "preview"
                ? "bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)] shadow-2xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Xem trước
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {mode === "wysiwyg" && editor ? (
            <>
              <button
                type="button"
                title="Heading 1"
                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("heading", { level: 1 })
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <Heading1 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Heading 2"
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("heading", { level: 2 })
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="In đậm"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("bold")
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="In nghiêng"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("italic")
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Code"
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("codeBlock")
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <Code className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Danh sách"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("bulletList")
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Danh sách số"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("orderedList")
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <ListOrdered className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Trích dẫn"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                className={`rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] ${
                  editor.isActive("blockquote")
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : ""
                }`}
              >
                <Quote className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Hoàn tác"
                onClick={() => editor.chain().focus().undo().run()}
                className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Làm lại"
                onClick={() => editor.chain().focus().redo().run()}
                className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </>
          ) : null}

          <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]">
            <ImagePlus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            {uploading ? "Đang tải..." : "Đính kèm tệp"}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.md"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {uploadError ? (
        <div className="border-b border-rose-300/70 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          {uploadError}
        </div>
      ) : null}

      {mode === "wysiwyg" ? (
        <EditorContent editor={editor} />
      ) : mode === "markdown" ? (
        <textarea
          value={value}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
          rows={18}
          placeholder="# Tiêu đề bài viết&#10;&#10;Nội dung Markdown..."
          className="min-h-[380px] w-full resize-y rounded-b-xl border-0 bg-[var(--bg-code)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] outline-none"
        />
      ) : (
        <div className="min-h-[380px] p-6">
          <RichContentRenderer
            markdown={value}
            apiBaseUrl={webApiClient.getBaseUrl()}
            downgradeH1
          />
        </div>
      )}
    </div>
  );
}
