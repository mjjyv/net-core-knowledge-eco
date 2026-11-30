"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { RichContentRenderer } from "@ecosystem/rich-content";
import Placeholder from "@tiptap/extension-placeholder";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { EditorContent, Extension, Node, useEditor, type Editor } from "@tiptap/react";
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

interface ActiveBlockSnapshot {
  label: string;
  pos: number;
  nodeSize: number;
  markdown: string;
}

const LiveImage = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      "data-raw-src": { default: null }
    };
  },
  parseHTML() {
    return [{ tag: "img[src]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["img", HTMLAttributes];
  }
});

const activeMdPluginKey = new PluginKey("activeMarkdownDecoration");

const ActiveMarkdownDecoration = Extension.create({
  name: "activeMarkdownDecoration",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: activeMdPluginKey,
        props: {
          decorations: (state) => {
            const { selection } = state;
            const $from = selection.$from;

            // If an atom node (e.g. image) is selected via NodeSelection
            const selectedNode = (selection as { node?: { nodeSize: number; type: { name: string } } }).node;
            if (selectedNode) {
              return DecorationSet.create(state.doc, [
                Decoration.node(selection.from, selection.from + selectedNode.nodeSize, {
                  class: "is-active-md-node"
                })
              ]);
            }

            for (let depth = $from.depth; depth >= 1; depth -= 1) {
              const node = $from.node(depth);
              const pos = $from.before(depth);
              const name = node.type.name;

              if (name === "heading") {
                const level = Number(node.attrs.level ?? 1);
                return DecorationSet.create(state.doc, [
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: "is-active-md-node",
                    "data-md-prefix": `${"#".repeat(level)} `
                  })
                ]);
              }

              if (name === "blockquote") {
                return DecorationSet.create(state.doc, [
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: "is-active-md-node",
                    "data-md-prefix": "> "
                  })
                ]);
              }

              if (name === "listItem") {
                return DecorationSet.create(state.doc, [
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: "is-active-md-node"
                  })
                ]);
              }

              if (name === "codeBlock") {
                return DecorationSet.create(state.doc, [
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: "is-active-md-node",
                    "data-md-prefix": "``` "
                  })
                ]);
              }
            }

            return DecorationSet.empty;
          }
        }
      })
    ];
  }
});

interface InlineProseNode {
  isText?: boolean;
  text?: string | null;
  marks?: readonly { type: { name: string } }[];
  forEach?: (cb: (child: InlineProseNode) => void) => void;
  type?: { name: string };
}

function serializeInlineNodeToMarkdown(node: InlineProseNode): string {
  if (node.isText) {
    let out = node.text ?? "";
    const marks = node.marks ?? [];
    if (marks.some((m) => m.type.name === "code")) {
      out = `\`${out}\``;
    }
    if (marks.some((m) => m.type.name === "bold")) {
      out = `**${out}**`;
    }
    if (marks.some((m) => m.type.name === "italic")) {
      out = `*${out}*`;
    }
    return out;
  }

  let acc = "";
  node.forEach?.((child) => {
    if (child.type?.name === "hardBreak") {
      acc += "\n";
    } else {
      acc += serializeInlineNodeToMarkdown(child);
    }
  });
  return acc;
}

function extractActiveBlockSnapshot(activeEditor: Editor): ActiveBlockSnapshot | null {
  const { selection } = activeEditor.state;
  const selectedNode = (selection as {
    node?: { type: { name: string }; nodeSize: number; attrs: Record<string, unknown> };
  }).node;

  if (selectedNode?.type.name === "image") {
    const alt = String(selectedNode.attrs.alt ?? "");
    const rawSrc = String(selectedNode.attrs["data-raw-src"] ?? selectedNode.attrs.src ?? "");
    return {
      label: "IMG",
      pos: selection.from,
      nodeSize: selectedNode.nodeSize,
      markdown: `![${alt}](${rawSrc})`
    };
  }

  const { $from } = selection;
  for (let depth = $from.depth; depth >= 1; depth -= 1) {
    const node = $from.node(depth);
    const pos = $from.before(depth);
    const name = node.type.name;
    const text = serializeInlineNodeToMarkdown(node as never);

    if (name === "heading") {
      const level = Number(node.attrs.level ?? 1);
      return {
        label: `H${level}`,
        pos,
        nodeSize: node.nodeSize,
        markdown: `${"#".repeat(level)} ${text}`
      };
    }

    if (name === "blockquote") {
      return {
        label: "Quote",
        pos,
        nodeSize: node.nodeSize,
        markdown: `> ${text}`
      };
    }

    if (name === "listItem") {
      const parentName = depth > 1 ? $from.node(depth - 1).type.name : "";
      const prefix = parentName === "orderedList" ? "1. " : "- ";
      return {
        label: parentName === "orderedList" ? "OL" : "UL",
        pos,
        nodeSize: node.nodeSize,
        markdown: `${prefix}${text}`
      };
    }

    if (name === "codeBlock") {
      const lang = String(node.attrs.language ?? "");
      return {
        label: "Code",
        pos,
        nodeSize: node.nodeSize,
        markdown: `\`\`\`${lang}\n${text}\n\`\`\``
      };
    }

    if (name === "paragraph" && depth === 1) {
      return {
        label: "P",
        pos,
        nodeSize: node.nodeSize,
        markdown: text
      };
    }
  }

  return null;
}

export interface TipTapMarkdownEditorProps {
  value: string;
  onChange: (nextMarkdown: string) => void;
  /**
   * Định danh tài liệu đang mở; khi đổi note khác, editor lập tức đồng bộ nội dung mới.
   */
  documentKey?: string;
  defaultMode?: EditorMode;
  hidePreviewTab?: boolean;
}

export function TipTapMarkdownEditor({
  value,
  onChange,
  documentKey,
  defaultMode = "wysiwyg",
  hidePreviewTab = false
}: TipTapMarkdownEditorProps) {
  const [mode, setMode] = useState<EditorMode>(
    hidePreviewTab && defaultMode === "preview" ? "markdown" : defaultMode
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activeBlock, setActiveBlock] = useState<ActiveBlockSnapshot | null>(null);
  const [activeBlockDraft, setActiveBlockDraft] = useState("");
  const suppressUpdateRef = useRef(false);
  const lastEmittedRef = useRef(value);
  const apiBaseUrl = webApiClient.getBaseUrl();

  const editor = useEditor({
    extensions: [
      StarterKit,
      LiveImage,
      ActiveMarkdownDecoration,
      Placeholder.configure({
        placeholder: "Soạn nội dung tri thức tại đây..."
      })
    ],
    content: markdownToTipTapHtml(value, apiBaseUrl),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "tiptap-live-preview min-h-[380px] px-5 py-4 text-[15px] leading-relaxed text-[var(--text-primary)] outline-none max-w-none"
      }
    },
    onSelectionUpdate: ({ editor: activeEditor }) => {
      if (suppressUpdateRef.current) {
        return;
      }
      const snap = extractActiveBlockSnapshot(activeEditor);
      setActiveBlock(snap);
      if (snap) {
        setActiveBlockDraft(snap.markdown);
      }
    },
    onUpdate: ({ editor: activeEditor }) => {
      if (suppressUpdateRef.current) {
        return;
      }
      const snap = extractActiveBlockSnapshot(activeEditor);
      setActiveBlock(snap);
      if (snap) {
        setActiveBlockDraft(snap.markdown);
      }
      const nextMd = tipTapHtmlToMarkdown(activeEditor.getHTML());
      lastEmittedRef.current = nextMd;
      onChange(nextMd);
    }
  });

  useEffect(() => {
    if (hidePreviewTab && mode === "preview") {
      setMode("markdown");
    }
  }, [hidePreviewTab, mode]);

  useEffect(() => {
    setActiveBlock(null);
    setActiveBlockDraft("");
  }, [documentKey]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    if (value === lastEmittedRef.current && documentKey === undefined) {
      return;
    }

    const expectedHtml = markdownToTipTapHtml(value, apiBaseUrl);
    if (editor.getHTML() !== expectedHtml) {
      suppressUpdateRef.current = true;
      editor.commands.setContent(expectedHtml, false);
      lastEmittedRef.current = value;
      suppressUpdateRef.current = false;
    }
  }, [editor, documentKey, value, apiBaseUrl]);

  function switchMode(nextMode: EditorMode) {
    if (nextMode === "wysiwyg" && editor) {
      const convertedHtml = markdownToTipTapHtml(value, apiBaseUrl);
      if (editor.getHTML() !== convertedHtml) {
        suppressUpdateRef.current = true;
        editor.commands.setContent(convertedHtml, false);
        lastEmittedRef.current = value;
        suppressUpdateRef.current = false;
      }
    }
    setMode(nextMode);
  }

  function applyActiveBlockMarkdown() {
    if (!editor || !activeBlock) {
      return;
    }
    const replacementHtml = markdownToTipTapHtml(activeBlockDraft, apiBaseUrl);
    editor
      .chain()
      .focus()
      .insertContentAt({ from: activeBlock.pos, to: activeBlock.pos + activeBlock.nodeSize }, replacementHtml)
      .run();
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
        editor.commands.setContent(markdownToTipTapHtml(nextMd, apiBaseUrl), false);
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
      <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/95 px-3 py-2 backdrop-blur-xs">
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
          {!hidePreviewTab ? (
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
          ) : null}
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
        <>
          {activeBlock ? (
            <div
              data-testid="active-block-markdown-bar"
              className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
            >
              <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-primary)]">
                {activeBlock.label}
              </span>
              <input
                type="text"
                value={activeBlockDraft}
                onChange={(e) => setActiveBlockDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyActiveBlockMarkdown();
                  }
                }}
                aria-label="Chỉnh sửa Markdown khối đang chọn"
                className="min-w-[200px] flex-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={applyActiveBlockMarkdown}
                className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
              >
                Áp dụng
              </button>
            </div>
          ) : null}
          <EditorContent editor={editor} />
        </>
      ) : mode === "markdown" ? (
        <textarea
          value={value}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
          rows={22}
          placeholder="# Tiêu đề bài viết&#10;&#10;Nội dung Markdown..."
          className="min-h-[520px] w-full resize-y rounded-b-xl border-0 bg-[var(--bg-code)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] outline-none"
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
