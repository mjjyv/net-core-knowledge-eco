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
import { useState, type ChangeEvent } from "react";
import { webApiClient } from "@/lib/client-api";
import { markdownToTipTapHtml, tipTapHtmlToMarkdown } from "@/lib/markdown-tiptap";

type EditorMode = "wysiwyg" | "markdown" | "preview";

export interface TipTapMarkdownEditorProps {
  value: string;
  onChange: (nextMarkdown: string) => void;
}

export function TipTapMarkdownEditor({ value, onChange }: TipTapMarkdownEditorProps) {
  const [mode, setMode] = useState<EditorMode>("wysiwyg");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: "Soạn nội dung tri thức Markdown / Rich Text tại đây..."
      })
    ],
    content: markdownToTipTapHtml(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "min-h-[340px] px-4 py-3 text-sm leading-relaxed text-slate-800 outline-none prose prose-slate max-w-none"
      }
    },
    onUpdate: ({ editor: activeEditor }) => {
      onChange(tipTapHtmlToMarkdown(activeEditor.getHTML()));
    }
  });

  function switchMode(nextMode: EditorMode) {
    if (nextMode === "wysiwyg" && editor) {
      const convertedHtml = markdownToTipTapHtml(value);
      if (editor.getHTML() !== convertedHtml) {
        editor.commands.setContent(convertedHtml, false);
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
      onChange(nextMd);
      if (mode === "wysiwyg" && editor) {
        editor.commands.setContent(markdownToTipTapHtml(nextMd), false);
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
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Mode & Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => switchMode("wysiwyg")}
            className={`rounded-lg px-2.5 py-1 font-semibold transition ${
              mode === "wysiwyg" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
            }`}
          >
            TipTap WYSIWYG
          </button>
          <button
            type="button"
            onClick={() => switchMode("markdown")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
              mode === "markdown" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Markdown
          </button>
          <button
            type="button"
            onClick={() => switchMode("preview")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
              mode === "preview" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Xem trước AST
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {mode === "wysiwyg" && editor ? (
            <>
              <button
                type="button"
                title="Heading 1"
                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("heading", { level: 1 }) ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <Heading1 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Heading 2"
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("heading", { level: 2 }) ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="In đậm"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("bold") ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="In nghiêng"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("italic") ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Code"
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("codeBlock") ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <Code className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Danh sách"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("bulletList") ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Danh sách số"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("orderedList") ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <ListOrdered className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Trích dẫn"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                className={`rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 ${
                  editor.isActive("blockquote") ? "bg-indigo-100 text-indigo-700" : ""
                }`}
              >
                <Quote className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Hoàn tác"
                onClick={() => editor.chain().focus().undo().run()}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Làm lại"
                onClick={() => editor.chain().focus().redo().run()}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </>
          ) : null}

          <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <ImagePlus className="h-3.5 w-3.5 text-indigo-600" />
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
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
          {uploadError}
        </div>
      ) : null}

      {mode === "wysiwyg" ? (
        <EditorContent editor={editor} />
      ) : mode === "markdown" ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={16}
          placeholder="# Tiêu đề bài viết&#10;&#10;Nội dung Markdown..."
          className="w-full resize-y border-0 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 outline-none"
        />
      ) : (
        <div className="min-h-[340px] p-5">
          <RichContentRenderer markdown={value} apiBaseUrl={webApiClient.getBaseUrl()} />
        </div>
      )}
    </div>
  );
}
