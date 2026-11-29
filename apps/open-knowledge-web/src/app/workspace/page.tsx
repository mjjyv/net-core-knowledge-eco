"use client";

import {
  formatNoteAsMarkdownFile,
  isFileSystemAccessSupported,
  normalizeNoteKey,
  pickLocalVaultDirectory,
  readMarkdownFilesFromDirectory,
  searchVaultNotes,
  writeNoteToDirectory,
  type FsDirectoryHandle,
  type VaultNoteRecord,
  type VaultStats,
  type WikiLinkEdgeRecord
} from "@ecosystem/pkm-core";
import { RichContentRenderer } from "@ecosystem/rich-content";
import {
  ArrowLeftRight,
  Database,
  Download,
  FilePlus2,
  FolderOpen,
  HardDrive,
  Link2,
  Save,
  Search,
  Trash2
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pkmVault } from "@/lib/pkm-vault";

type WorkspaceViewMode = "edit" | "split" | "preview";

const STARTER_NOTE_1_ID = "starter-welcome-pkm";
const STARTER_NOTE_2_ID = "starter-local-first-arch";

export default function WebPkmWorkspacePage() {
  const [notes, setNotes] = useState<VaultNoteRecord[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("split");

  const [outgoingLinks, setOutgoingLinks] = useState<WikiLinkEdgeRecord[]>([]);
  const [backlinks, setBacklinks] = useState<WikiLinkEdgeRecord[]>([]);
  const [stats, setStats] = useState<VaultStats>({
    noteCount: 0,
    wikiLinkCount: 0,
    crdtUpdateCount: 0
  });

  const [fsSupported, setFsSupported] = useState(false);
  const [dirHandle, setDirHandle] = useState<FsDirectoryHandle | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const saveTimerRef = useRef<number | null>(null);

  const refreshGraphAndStats = useCallback(async (note: VaultNoteRecord | null) => {
    const [nextStats, out, back] = await Promise.all([
      pkmVault.getStats(),
      note ? pkmVault.getOutgoingLinks(note.id) : Promise.resolve([]),
      note ? pkmVault.getBacklinks(note) : Promise.resolve([])
    ]);
    setStats(nextStats);
    setOutgoingLinks(out);
    setBacklinks(back);
  }, []);

  useEffect(() => {
    setFsSupported(isFileSystemAccessSupported());

    let active = true;
    async function bootstrap() {
      try {
        await pkmVault.migrateLegacyLocalStorage();
        let list = await pkmVault.listNotes();

        if (list.length === 0) {
          await pkmVault.saveNote({
            id: STARTER_NOTE_2_ID,
            title: "Kiến trúc Local-First",
            slug: "kien-truc-local-first",
            markdownContent:
              "# Kiến trúc Local-First\n\nDữ liệu tri thức được lưu bền vững ngay trên **IndexedDB** (`vault_notes`, `wiki_links_index`, `crdt_yjs_updates`) giúp đọc, tìm kiếm toàn văn và ghi chú hoàn toàn ngoại tuyến.\n\nXem lại [[Chào mừng tới Web PKM Workspace]].",
            tags: ["local-first", "indexeddb"],
            sourceType: "local"
          });

          await pkmVault.saveNote({
            id: STARTER_NOTE_1_ID,
            title: "Chào mừng tới Web PKM Workspace",
            slug: "chao-mung-toi-web-pkm-workspace",
            markdownContent:
              "# Web PKM Workspace (Phase 21)\n\nKhông gian ghi chú cá nhân vận hành theo triết lý [[Kiến trúc Local-First]].\n\n- Tạo liên kết hai chiều bằng cú pháp `[[Tên ghi chú]]`\n- Tìm kiếm toàn văn tiếng Việt không cần kết nối mạng\n- Đồng bộ bài viết từ Open Knowledge Portal bằng nút **Lưu vào Workspace**\n- Kết nối thư mục `.md` thật qua **File System Access API**",
            tags: ["pkm", "workspace"],
            sourceType: "local"
          });

          list = await pkmVault.listNotes();
        }

        if (!active) return;
        setNotes(list);

        const requestedId =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("noteId")
            : null;
        const initialNote =
          (requestedId ? list.find((n) => n.id === requestedId) : undefined) ?? list[0] ?? null;

        setActiveNoteId(initialNote?.id ?? null);
        await refreshGraphAndStats(initialNote);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [refreshGraphAndStats]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? null,
    [notes, activeNoteId]
  );

  const searchResults = useMemo(
    () => searchVaultNotes(notes, searchQuery),
    [notes, searchQuery]
  );

  const noteKeyMap = useMemo(() => {
    const map = new Map<string, VaultNoteRecord>();
    for (const n of notes) {
      map.set(normalizeNoteKey(n.title), n);
      map.set(normalizeNoteKey(n.slug), n);
    }
    return map;
  }, [notes]);

  async function selectNote(note: VaultNoteRecord) {
    setActiveNoteId(note.id);
    await refreshGraphAndStats(note);
  }

  async function persistNoteChange(updated: VaultNoteRecord) {
    const saved = await pkmVault.saveNote(updated);
    setNotes((prev) =>
      prev
        .map((n) => (n.id === saved.id ? saved : n))
        .sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))
    );
    await refreshGraphAndStats(saved);
    setStatusMessage(`Đã tự động lưu vào IndexedDB (${new Date().toLocaleTimeString("vi-VN")}).`);
  }

  function handleFieldChange(patch: Partial<Pick<VaultNoteRecord, "title" | "markdownContent" | "tags">>) {
    if (!activeNote) return;

    const optimistic: VaultNoteRecord = {
      ...activeNote,
      ...patch,
      updatedAtUtc: new Date().toISOString()
    };

    setNotes((prev) => prev.map((n) => (n.id === optimistic.id ? optimistic : n)));

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistNoteChange(optimistic);
    }, 400);
  }

  async function handleCreateNote(customTitle?: string) {
    const id = crypto.randomUUID();
    const title = customTitle?.trim() || "Ghi chú mới";
    const saved = await pkmVault.saveNote({
      id,
      title,
      markdownContent: `# ${title}\n\nNội dung ghi chú...`,
      tags: ["local"],
      sourceType: "local"
    });
    setNotes((prev) => [saved, ...prev]);
    setActiveNoteId(saved.id);
    await refreshGraphAndStats(saved);
  }

  async function handleDeleteNote(noteId: string) {
    await pkmVault.deleteNote(noteId);
    const remaining = notes.filter((n) => n.id !== noteId);
    setNotes(remaining);
    const next = remaining[0] ?? null;
    setActiveNoteId(next?.id ?? null);
    await refreshGraphAndStats(next);
  }

  async function handleOpenLocalDirectory() {
    try {
      const picked = await pickLocalVaultDirectory();
      if (!picked) {
        setStatusMessage("Trình duyệt hiện tại không hỗ trợ File System Access API.");
        return;
      }

      setDirHandle(picked);
      const imported = await readMarkdownFilesFromDirectory(picked);
      for (const file of imported) {
        const stableId = `fs:${normalizeNoteKey(file.filePath)}`;
        await pkmVault.saveNote({
          id: stableId,
          title: file.title,
          markdownContent: file.markdownContent,
          tags: ["disk"],
          sourceType: "filesystem",
          filePath: file.filePath
        });
      }

      const reloaded = await pkmVault.listNotes();
      setNotes(reloaded);
      const first = reloaded[0] ?? null;
      setActiveNoteId(first?.id ?? null);
      await refreshGraphAndStats(first);
      setStatusMessage(`Đã đồng bộ ${imported.length} tệp .md từ thư mục "${picked.name}".`);
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setStatusMessage("Không thể đọc thư mục cục bộ.");
      }
    }
  }

  async function handleWriteActiveToDisk() {
    if (!activeNote) return;
    if (dirHandle) {
      const fileName = await writeNoteToDirectory(dirHandle, activeNote);
      setStatusMessage(`Đã ghi tệp ${fileName} xuống thư mục "${dirHandle.name}".`);
      return;
    }

    const blob = new Blob([formatNoteAsMarkdownFile(activeNote)], {
      type: "text/markdown;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeNote.slug || activeNote.id}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-7 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <HardDrive className="h-4 w-4" />
            Web PKM Workspace · Local-First IndexedDB
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Không Gian Ghi Chú &amp; Đồ Thị Tri Thức Cá Nhân
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCreateNote()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <FilePlus2 className="h-4 w-4" />
            Ghi chú mới
          </button>

          {fsSupported ? (
            <button
              type="button"
              onClick={() => void handleOpenLocalDirectory()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FolderOpen className="h-4 w-4 text-emerald-600" />
              {dirHandle ? `Thư mục: ${dirHandle.name}` : "Mở thư mục .md"}
            </button>
          ) : null}

          {activeNote ? (
            <button
              type="button"
              onClick={() => void handleWriteActiveToDisk()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {dirHandle ? <Save className="h-4 w-4 text-indigo-600" /> : <Download className="h-4 w-4" />}
              {dirHandle ? "Ghi ra đĩa" : "Tải .md"}
            </button>
          ) : null}
        </div>
      </div>

      {statusMessage ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {statusMessage}
        </div>
      ) : null}

      {loading ? (
        <div className="h-96 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Vault Explorer + Client Full-Text Search */}
          <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm toàn văn (Client)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="max-h-[540px] space-y-1.5 overflow-y-auto pr-1">
              {searchResults.map(({ note, snippet }) => {
                const isActive = note.id === activeNote?.id;
                return (
                  <div
                    key={note.id}
                    className={`group rounded-xl border p-3 transition ${
                      isActive
                        ? "border-indigo-300 bg-indigo-50/70"
                        : "border-slate-100 bg-slate-50/60 hover:border-slate-200 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void selectNote(note)}
                        className="flex-1 text-left"
                      >
                        <div className="line-clamp-1 text-xs font-bold text-slate-900">
                          {note.title}
                        </div>
                        {searchQuery.trim() ? (
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{snippet}</p>
                        ) : null}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id)}
                        title="Xóa ghi chú"
                        className="rounded p-1 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px]">
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold uppercase ${
                          note.sourceType === "portal"
                            ? "bg-indigo-100 text-indigo-700"
                            : note.sourceType === "filesystem"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {note.sourceType}
                      </span>
                      <span className="truncate font-mono text-slate-400">
                        {note.tags.slice(0, 2).join(", ")}
                      </span>
                    </div>
                  </div>
                );
              })}

              {searchResults.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Không tìm thấy ghi chú phù hợp.
                </p>
              ) : null}
            </div>
          </aside>

          {/* Center Editor & AST Preview */}
          <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6">
            {activeNote ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) => handleFieldChange({ title: e.target.value })}
                    className="min-w-0 flex-1 text-lg font-bold text-slate-900 outline-none"
                    placeholder="Tiêu đề ghi chú..."
                  />

                  <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5 text-xs">
                    {(
                      [
                        { id: "edit", label: "Soạn" },
                        { id: "split", label: "Chia đôi" },
                        { id: "preview", label: "Xem trước" }
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setViewMode(tab.id)}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          viewMode === tab.id ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={activeNote.tags.join(", ")}
                  onChange={(e) =>
                    handleFieldChange({
                      tags: e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                    })
                  }
                  placeholder="tags: pkm, architecture..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                />

                <div className={`grid gap-4 ${viewMode === "split" ? "md:grid-cols-2" : ""}`}>
                  {viewMode !== "preview" ? (
                    <textarea
                      value={activeNote.markdownContent}
                      onChange={(e) => handleFieldChange({ markdownContent: e.target.value })}
                      rows={18}
                      className="w-full resize-y rounded-xl border border-slate-200 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100 outline-none"
                    />
                  ) : null}

                  {viewMode !== "edit" ? (
                    <div className="max-h-[430px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <RichContentRenderer markdown={activeNote.markdownContent} />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-slate-500">
                Hãy chọn hoặc tạo một ghi chú mới để bắt đầu.
              </div>
            )}
          </section>

          {/* Right Inspector: WikiLinks, Backlinks & IndexedDB Telemetry */}
          <aside className="space-y-4 lg:col-span-3">
            {/* Outgoing [[WikiLinks]] */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                <Link2 className="h-4 w-4 text-indigo-600" />
                [[WikiLinks]] Đi ({outgoingLinks.length})
              </h2>
              {outgoingLinks.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  Dùng cú pháp <code className="rounded bg-slate-100 px-1">[[Tên ghi chú]]</code> để liên kết.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5 text-xs">
                  {outgoingLinks.map((edge) => {
                    const targetNote = noteKeyMap.get(edge.targetNormalized);
                    return (
                      <li key={edge.id}>
                        {targetNote ? (
                          <button
                            type="button"
                            onClick={() => void selectNote(targetNote)}
                            className="flex w-full items-center justify-between rounded-lg bg-indigo-50 px-2.5 py-1.5 text-left font-medium text-indigo-700 hover:bg-indigo-100"
                          >
                            <span className="truncate">{edge.targetLabel}</span>
                            <span className="text-[10px]">Mở →</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleCreateNote(edge.targetLabel)}
                            className="flex w-full items-center justify-between rounded-lg border border-dashed border-amber-300 bg-amber-50 px-2.5 py-1.5 text-left font-medium text-amber-800 hover:bg-amber-100"
                          >
                            <span className="truncate">{edge.targetLabel}</span>
                            <span className="text-[10px]">+ Tạo</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Backlinks */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                <ArrowLeftRight className="h-4 w-4 text-emerald-600" />
                Backlinks ({backlinks.length})
              </h2>
              {backlinks.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">Chưa có ghi chú nào trỏ về ghi chú này.</p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs">
                  {backlinks.map((edge) => {
                    const sourceNote = notes.find((n) => n.id === edge.sourceNoteId);
                    return (
                      <li key={edge.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                        <button
                          type="button"
                          onClick={() => sourceNote && void selectNote(sourceNote)}
                          className="font-semibold text-indigo-700 hover:underline"
                        >
                          {edge.sourceTitle}
                        </button>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                          {edge.contextSnippet}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* IndexedDB Store Telemetry */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
              <h2 className="flex items-center gap-1.5 font-bold uppercase tracking-wide text-slate-700">
                <Database className="h-4 w-4 text-slate-500" />
                IndexedDB Telemetry
              </h2>
              <dl className="mt-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between">
                  <dt className="text-slate-500">vault_notes</dt>
                  <dd className="font-bold text-slate-900">{stats.noteCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">wiki_links_index</dt>
                  <dd className="font-bold text-slate-900">{stats.wikiLinkCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">crdt_yjs_updates</dt>
                  <dd className="font-bold text-slate-900">{stats.crdtUpdateCount}</dd>
                </div>
              </dl>
              {activeNote ? (
                <p className="mt-3 truncate border-t border-slate-100 pt-2 font-mono text-[10px] text-slate-400">
                  SHA-256: {activeNote.contentSha256.slice(0, 16)}
                </p>
              ) : null}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
