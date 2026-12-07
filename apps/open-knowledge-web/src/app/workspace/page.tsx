"use client";

import {
  ArticleStatus,
  EcosystemApiError,
  type TopicOverviewDto
} from "@ecosystem/contracts";
import {
  formatNoteAsMarkdownFile,
  isFileSystemAccessSupported,
  normalizeNoteKey,
  pickLocalVaultDirectory,
  readMarkdownFilesFromDirectory,
  searchVaultNotes,
  writeNoteToDirectory,
  type FsDirectoryHandle,
  type VaultFolderRecord,
  type VaultNoteRecord,
  type VaultStats,
  type WikiLinkEdgeRecord
} from "@ecosystem/pkm-core";
import { RichContentRenderer } from "@ecosystem/rich-content";
import {
  ArrowLeftRight,
  Check,
  Database,
  Download,
  ExternalLink,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Link2,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Save,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { TipTapMarkdownEditor } from "@/components/studio/TipTapMarkdownEditor";
import { webApiClient } from "@/lib/client-api";
import { getPkmVaultForUser } from "@/lib/pkm-vault";

type WorkspaceViewMode = "editor" | "split" | "preview";

const STARTER_NOTE_1_ID = "starter-welcome-pkm";
const STARTER_NOTE_2_ID = "starter-local-first-arch";
const SIDEBAR_WIDTH_STORAGE_KEY = "ecosystem-workspace-sidebar-width";

export default function WebPkmWorkspacePage() {
  const { user, isLoading: authLoading, hasRole } = useAuth();
  const canPublishToPortal = hasRole("Host", "Presenter");
  const vault = useMemo(() => getPkmVaultForUser(user?.id), [user?.id]);

  const [notes, setNotes] = useState<VaultNoteRecord[]>([]);
  const [folders, setFolders] = useState<VaultFolderRecord[]>([]);
  const [selectedFolderFilter, setSelectedFolderFilter] = useState<string>("all");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState("");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("editor");
  const [isFullWidth, setIsFullWidth] = useState(true);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showInspector, setShowInspector] = useState(false);
  const [showPublishMeta, setShowPublishMeta] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);

  // Publish / Metadata enrichment (reusing Studio capabilities)
  const [topics, setTopics] = useState<TopicOverviewDto[]>([]);
  const [publishCategoryId, setPublishCategoryId] = useState("");
  const [publishSummary, setPublishSummary] = useState("");
  const [publishSlug, setPublishSlug] = useState("");
  const [publishStatus, setPublishStatus] = useState<ArticleStatus>(ArticleStatus.Published);
  const [publishing, setPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);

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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const saveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<VaultNoteRecord | null>(null);
  const selectionSeqRef = useRef(0);
  const draggingSidebarRef = useRef(false);

  // Restore saved sidebar width cleanly
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
      if (saved) {
        const parsed = Number.parseInt(saved, 10);
        if (parsed >= 210 && parsed <= 460) {
          setSidebarWidth(parsed);
        }
      }
    } catch {
      /* ignore storage blocked */
    }
  }, []);

  // Drag resize listener for sidebar splitter
  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!draggingSidebarRef.current) return;
      const clamped = Math.min(460, Math.max(210, e.clientX - 16));
      setSidebarWidth(clamped);
    }

    function onMouseUp() {
      if (!draggingSidebarRef.current) return;
      draggingSidebarRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      try {
        window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(sidebarWidth));
      } catch {
        /* ignore */
      }
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [sidebarWidth]);

  // Load Taxonomy categories for direct publishing from Workspace
  useEffect(() => {
    if (!canPublishToPortal) return;
    void webApiClient.taxonomy
      .getOverview()
      .then((overview) => {
        setTopics(overview);
        const firstCat = overview[0]?.aspects[0]?.categories[0];
        if (firstCat && !publishCategoryId) {
          setPublishCategoryId(firstCat.id);
        }
      })
      .catch(() => {
        /* taxonomy offline fallback */
      });
  }, [canPublishToPortal, publishCategoryId]);

  const refreshGraphAndStats = useCallback(
    async (note: VaultNoteRecord | null) => {
      const seq = ++selectionSeqRef.current;
      const [nextStats, out, back] = await Promise.all([
        vault.getStats(),
        note ? vault.getOutgoingLinks(note.id) : Promise.resolve([]),
        note ? vault.getBacklinks(note) : Promise.resolve([])
      ]);
      if (seq !== selectionSeqRef.current) {
        return;
      }
      setStats(nextStats);
      setOutgoingLinks(out);
      setBacklinks(back);
    },
    [vault]
  );

  // Bootstrap or reload when active account (`vault`) changes
  useEffect(() => {
    if (authLoading) return;
    setFsSupported(isFileSystemAccessSupported());

    let active = true;
    setLoading(true);
    setStatusMessage(null);
    setErrorMessage(null);
    setPublishedSlug(null);

    async function bootstrap() {
      try {
        if (!user?.id) {
          await vault.migrateLegacyLocalStorage();
        }
        const [initialList, folderList] = await Promise.all([vault.listNotes(), vault.listFolders()]);
        let list = initialList;

        if (list.length === 0) {
          await vault.saveNote({
            id: STARTER_NOTE_2_ID,
            title: "Kiến trúc Local-First",
            slug: "kien-truc-local-first",
            markdownContent:
              "# Kiến trúc Local-First\n\nDữ liệu tri thức được lưu bền vững ngay trên trình duyệt giúp đọc, tìm kiếm toàn văn và ghi chú hoàn toàn ngoại tuyến.\n\nXem lại [[Chào mừng tới Web PKM Workspace]].",
            tags: ["local-first", "indexeddb"],
            sourceType: "local"
          });

          await vault.saveNote({
            id: STARTER_NOTE_1_ID,
            title: "Chào mừng tới Web PKM Workspace",
            slug: "chao-mung-toi-web-pkm-workspace",
            markdownContent:
              "# Web PKM Workspace\n\nKhông gian ghi chú cá nhân riêng tư theo từng tài khoản và vận hành theo triết lý [[Kiến trúc Local-First]].\n\n- Tạo liên kết hai chiều bằng cú pháp `[[Tên ghi chú]]`\n- Soạn thảo trực quan WYSIWYG, Markdown hoặc xem trước tức thì\n- Đính kèm hình ảnh, tài liệu trực tiếp và xuất bản bài viết chỉ với một lần bấm",
            tags: ["pkm", "workspace"],
            sourceType: "local"
          });

          list = await vault.listNotes();
        }

        if (!active) return;
        setNotes(list);
        setFolders(folderList);
        setSelectedFolderFilter("all");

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
        saveTimerRef.current = null;
      }
    };
  }, [authLoading, user?.id, vault, refreshGraphAndStats]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? null,
    [notes, activeNoteId]
  );

  const filteredNotesByFolder = useMemo(() => {
    if (selectedFolderFilter === "all") return notes;
    if (selectedFolderFilter === "unfiled") return notes.filter((n) => !n.folderId);
    return notes.filter((n) => n.folderId === selectedFolderFilter);
  }, [notes, selectedFolderFilter]);

  const searchResults = useMemo(
    () => searchVaultNotes(filteredNotesByFolder, searchQuery),
    [filteredNotesByFolder, searchQuery]
  );

  const folderNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of folders) {
      map.set(f.id, f.name);
    }
    return map;
  }, [folders]);

  const unfiledNoteCount = useMemo(
    () => notes.filter((n) => !n.folderId).length,
    [notes]
  );

  const noteKeyMap = useMemo(() => {
    const map = new Map<string, VaultNoteRecord>();
    for (const n of notes) {
      map.set(normalizeNoteKey(n.title), n);
      map.set(normalizeNoteKey(n.slug), n);
    }
    return map;
  }, [notes]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    if (pending) {
      pendingDraftRef.current = null;
      await vault.saveNote(pending);
    }
  }, [vault]);

  function selectNote(note: VaultNoteRecord) {
    if (note.id === activeNoteId) return;
    void flushPendingSave();
    setActiveNoteId(note.id);
    setPublishedSlug(null);
    setErrorMessage(null);
    void refreshGraphAndStats(note);
  }

  async function persistNoteChange(updated: VaultNoteRecord) {
    pendingDraftRef.current = null;
    const saved = await vault.saveNote(updated);
    setNotes((prev) =>
      prev
        .map((n) => (n.id === saved.id ? saved : n))
        .sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))
    );
    if (saved.id === activeNoteId) {
      await refreshGraphAndStats(saved);
    }
    setStatusMessage(`Đã tự động lưu (${new Date().toLocaleTimeString("vi-VN")}).`);
  }

  function handleFieldChange(patch: Partial<Pick<VaultNoteRecord, "title" | "markdownContent" | "tags">>) {
    if (!activeNote) return;

    const optimistic: VaultNoteRecord = {
      ...activeNote,
      ...patch,
      updatedAtUtc: new Date().toISOString()
    };

    pendingDraftRef.current = optimistic;
    setNotes((prev) => prev.map((n) => (n.id === optimistic.id ? optimistic : n)));

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistNoteChange(optimistic);
    }, 350);
  }

  async function handleCreateNote(customTitle?: string) {
    await flushPendingSave();
    const id = crypto.randomUUID();
    const title = customTitle?.trim() || "Ghi chú mới";
    const targetFolderId =
      selectedFolderFilter !== "all" && selectedFolderFilter !== "unfiled"
        ? selectedFolderFilter
        : null;
    const saved = await vault.saveNote({
      id,
      title,
      markdownContent: `# ${title}\n\nBắt đầu ghi chú hoặc bài viết tại đây...`,
      tags: ["local"],
      sourceType: "local",
      folderId: targetFolderId
    });
    setNotes((prev) => [saved, ...prev]);
    setActiveNoteId(saved.id);
    setPublishedSlug(null);
    await refreshGraphAndStats(saved);
  }

  async function handleCreateFolder(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    try {
      const created = await vault.createFolder(trimmed);
      setFolders((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name, "vi", { sensitivity: "base" }))
      );
      setNewFolderName("");
      setCreatingFolder(false);
      setSelectedFolderFilter(created.id);
      setStatusMessage(`Đã tạo thư mục "${created.name}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Không thể tạo thư mục.");
    }
  }

  async function handleRenameFolder(folderId: string) {
    const trimmed = editingFolderName.trim();
    if (!trimmed) {
      setEditingFolderId(null);
      return;
    }
    try {
      const updated = await vault.renameFolder(folderId, trimmed);
      if (updated) {
        setFolders((prev) =>
          prev
            .map((f) => (f.id === folderId ? updated : f))
            .sort((a, b) => a.name.localeCompare(b.name, "vi", { sensitivity: "base" }))
        );
        setStatusMessage(`Đã đổi tên thư mục thành "${updated.name}".`);
      }
      setEditingFolderId(null);
      setEditingFolderName("");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Không thể đổi tên thư mục.");
    }
  }

  async function handleDeleteFolder(folder: VaultFolderRecord) {
    await flushPendingSave();
    await vault.deleteFolder(folder.id);
    setFolders((prev) => prev.filter((f) => f.id !== folder.id));
    setNotes((prev) =>
      prev.map((n) => (n.folderId === folder.id ? { ...n, folderId: null } : n))
    );
    if (selectedFolderFilter === folder.id) {
      setSelectedFolderFilter("all");
    }
    if (editingFolderId === folder.id) {
      setEditingFolderId(null);
      setEditingFolderName("");
    }
    setStatusMessage(`Đã xóa thư mục "${folder.name}" (các ghi chú bên trong được giữ lại ở gốc).`);
  }

  async function handleMoveNoteToFolder(noteId: string, folderId: string | null) {
    await flushPendingSave();
    const updated = await vault.moveNoteToFolder(noteId, folderId);
    if (!updated) return;
    setNotes((prev) =>
      prev
        .map((n) => (n.id === updated.id ? updated : n))
        .sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))
    );
    const label = folderId ? folderNameMap.get(folderId) ?? "Thư mục" : "Chưa phân loại";
    setStatusMessage(`Đã chuyển ghi chú vào "${label}".`);
  }

  async function handleDeleteNote(noteId: string) {
    if (pendingDraftRef.current?.id === noteId) {
      pendingDraftRef.current = null;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    }
    await vault.deleteNote(noteId);
    const remaining = notes.filter((n) => n.id !== noteId);
    setNotes(remaining);
    const next = activeNoteId === noteId ? remaining[0] ?? null : activeNote;
    setActiveNoteId(next?.id ?? null);
    await refreshGraphAndStats(next);
  }

  async function handleOpenLocalDirectory() {
    try {
      const picked = await pickLocalVaultDirectory();
      if (!picked) {
        setStatusMessage("Trình duyệt hiện tại không hỗ trợ mở thư mục cục bộ.");
        return;
      }

      setDirHandle(picked);
      const imported = await readMarkdownFilesFromDirectory(picked);
      for (const file of imported) {
        const stableId = `fs:${normalizeNoteKey(file.filePath)}`;
        await vault.saveNote({
          id: stableId,
          title: file.title,
          markdownContent: file.markdownContent,
          tags: ["disk"],
          sourceType: "filesystem",
          filePath: file.filePath
        });
      }

      const reloaded = await vault.listNotes();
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

  async function handlePublishActiveNote() {
    if (!activeNote || !publishCategoryId || !canPublishToPortal) return;
    setPublishing(true);
    setErrorMessage(null);
    setPublishedSlug(null);

    try {
      await flushPendingSave();
      const created = await webApiClient.articles.create({
        categoryId: publishCategoryId,
        title: activeNote.title.trim().length >= 5 ? activeNote.title.trim() : `${activeNote.title.trim()} (Ghi chú)`,
        slug: publishSlug.trim() || null,
        summary: publishSummary.trim() || `Ghi chú được xuất bản từ PKM Workspace của ${user?.username ?? "tác giả"}.`,
        markdownContent: activeNote.markdownContent,
        status: publishStatus,
        tags: activeNote.tags
      });
      setPublishedSlug(created.slug);
      setStatusMessage(`Đã xuất bản ghi chú thành bài viết "${created.title}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError ? err.message : "Không thể xuất bản ghi chú lên Thư viện."
      );
    } finally {
      setPublishing(false);
    }
  }

  const containerWidthCls = isFullWidth ? "w-full px-4 sm:px-6" : "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

  return (
    <div className="min-h-full bg-[var(--bg-canvas)]">
      {/* Workspace Header Toolbar */}
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className={`${containerWidthCls} flex flex-col justify-between gap-3 py-4 lg:flex-row lg:items-center`}>
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                <HardDrive className="h-3.5 w-3.5" />
                <span>Không gian ghi chú cá nhân</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium normal-case text-[var(--text-primary)]">
                  <UserCheck className="h-3 w-3 text-[var(--accent-primary)]" />
                  {user ? `Kho riêng: ${user.username}` : "Kho khách (trình duyệt)"}
                </span>
                {statusMessage && !publishedSlug ? (
                  <span className="inline-flex items-center rounded-full border border-emerald-300/60 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium normal-case text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {statusMessage}
                  </span>
                ) : null}
              </div>
              <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Không Gian Ghi Chú &amp; Soạn Thảo
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFullWidth((prev) => !prev)}
              data-testid="workspace-width-toggle"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              title={isFullWidth ? "Thu gọn khung vừa phải" : "Mở rộng 100% chiều ngang"}
            >
              {isFullWidth ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isFullWidth ? "Khung chuẩn" : "Rộng 100%"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSidebar((prev) => !prev)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              {showSidebar ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
              <span>Ghi chú ({notes.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowInspector((prev) => !prev)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              {showInspector ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
              <span>Liên kết ({outgoingLinks.length + backlinks.length})</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCreateNote()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <FilePlus2 className="h-4 w-4" />
              Ghi chú mới
            </button>

            {fsSupported ? (
              <button
                type="button"
                onClick={() => void handleOpenLocalDirectory()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <FolderOpen className="h-4 w-4 text-[var(--accent-primary)]" />
                {dirHandle ? `Thư mục: ${dirHandle.name}` : "Mở thư mục .md"}
              </button>
            ) : null}

            {activeNote ? (
              <button
                type="button"
                onClick={() => void handleWriteActiveToDisk()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {dirHandle ? <Save className="h-4 w-4 text-[var(--accent-primary)]" /> : <Download className="h-4 w-4" />}
                {dirHandle ? "Ghi ra đĩa" : "Tải .md"}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className={`${containerWidthCls} space-y-4 py-6`}>
        {statusMessage && publishedSlug ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300/70 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <span>{statusMessage}</span>
            <Link href={`/articles/${publishedSlug}`} className="inline-flex items-center gap-1 font-bold underline">
              <span>Mở bài viết vừa đăng</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-lg border border-rose-300/70 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            {errorMessage}
          </div>
        ) : null}

        {loading || authLoading ? (
          <div className="h-96 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-0">
            {/* Resizable Left Notes Sidebar */}
            {showSidebar ? (
              <>
                <aside
                  style={{ ["--sidebar-w" as string]: `${sidebarWidth}px` }}
                  className="w-full shrink-0 space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 lg:w-[var(--sidebar-w)]"
                >
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm toàn văn (Client)..."
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>

                  {/* Workspace Folders Panel */}
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5" data-testid="workspace-folders-panel">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <Folder className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        Thư mục ({folders.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCreatingFolder((prev) => !prev);
                          setNewFolderName("");
                        }}
                        data-testid="workspace-create-folder-btn"
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
                        title="Tạo thư mục mới"
                      >
                        <FolderPlus className="h-3 w-3" />
                        Tạo
                      </button>
                    </div>

                    {creatingFolder ? (
                      <form onSubmit={(e) => void handleCreateFolder(e)} className="mb-2 flex items-center gap-1">
                        <input
                          type="text"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          placeholder="Tên thư mục..."
                          autoFocus
                          data-testid="workspace-folder-input"
                          className="h-7 min-w-0 flex-1 rounded-md border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          data-testid="workspace-folder-submit"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
                          title="Lưu thư mục"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCreatingFolder(false);
                            setNewFolderName("");
                          }}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                          title="Hủy"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : null}

                    <div className="space-y-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setSelectedFolderFilter("all")}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left transition-colors ${
                          selectedFolderFilter === "all"
                            ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span>Tất cả ghi chú</span>
                        <span className="font-mono text-[10px] opacity-80">{notes.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedFolderFilter("unfiled")}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left transition-colors ${
                          selectedFolderFilter === "unfiled"
                            ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span>Chưa phân loại</span>
                        <span className="font-mono text-[10px] opacity-80">{unfiledNoteCount}</span>
                      </button>

                      {folders.map((folder) => {
                        const isSelected = selectedFolderFilter === folder.id;
                        const isEditing = editingFolderId === folder.id;
                        const count = notes.filter((n) => n.folderId === folder.id).length;

                        if (isEditing) {
                          return (
                            <form
                              key={folder.id}
                              onSubmit={(e) => {
                                e.preventDefault();
                                void handleRenameFolder(folder.id);
                              }}
                              className="flex items-center gap-1 py-0.5"
                            >
                              <input
                                type="text"
                                value={editingFolderName}
                                onChange={(e) => setEditingFolderName(e.target.value)}
                                autoFocus
                                data-testid="workspace-folder-rename-input"
                                className="h-7 min-w-0 flex-1 rounded-md border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)] focus:outline-none"
                              />
                              <button
                                type="submit"
                                data-testid="workspace-folder-rename-save"
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                                title="Lưu tên mới"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFolderId(null);
                                  setEditingFolderName("");
                                }}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-muted)]"
                                title="Hủy"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          );
                        }

                        return (
                          <div
                            key={folder.id}
                            data-testid="workspace-folder-item"
                            className={`group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 transition-colors ${
                              isSelected
                                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedFolderFilter(folder.id)}
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                            >
                              <Folder className="h-3.5 w-3.5 shrink-0 opacity-80" />
                              <span className="truncate">{folder.name}</span>
                            </button>

                            <div className="flex shrink-0 items-center gap-0.5">
                              <span className="mr-1 font-mono text-[10px] opacity-75">{count}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFolderId(folder.id);
                                  setEditingFolderName(folder.name);
                                }}
                                data-testid="workspace-folder-rename-btn"
                                title="Đổi tên thư mục"
                                className="rounded p-0.5 text-[var(--text-muted)] opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--bg-surface)] hover:text-[var(--accent-primary)]"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteFolder(folder)}
                                data-testid="workspace-folder-delete-btn"
                                title="Xóa thư mục"
                                className="rounded p-0.5 text-[var(--text-muted)] opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    {searchResults.map(({ note, snippet }) => {
                      const isActive = note.id === activeNote?.id;
                      return (
                        <div
                          key={note.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => selectNote(note)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              selectNote(note);
                            }
                          }}
                          className={`group cursor-pointer rounded-lg border px-3 py-2.5 transition-colors select-none ${
                            isActive
                              ? "border-[var(--accent-primary)]/60 bg-[var(--accent-soft)]"
                              : "border-transparent bg-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div
                                className={`line-clamp-2 text-xs font-semibold ${
                                  isActive ? "text-[var(--accent-primary)]" : "text-[var(--text-primary)]"
                                }`}
                              >
                                {note.title}
                              </div>
                              {searchQuery.trim() ? (
                                <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                                  {snippet}
                                </p>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteNote(note.id);
                              }}
                              title="Xóa ghi chú"
                              className="shrink-0 rounded p-1 text-[var(--text-muted)] opacity-0 transition group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                            <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium uppercase text-[var(--text-secondary)]">
                              {note.sourceType}
                            </span>
                            <span className="truncate font-mono text-[var(--text-muted)]">
                              {note.tags.slice(0, 2).join(", ")}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    {searchResults.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                        Không tìm thấy ghi chú phù hợp.
                      </p>
                    ) : null}
                  </div>
                </aside>

                {/* Draggable Sidebar Splitter */}
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Kéo để thay đổi độ rộng thanh ghi chú"
                  data-testid="workspace-sidebar-resizer"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    draggingSidebarRef.current = true;
                    document.body.style.cursor = "col-resize";
                    document.body.style.userSelect = "none";
                  }}
                  className="hidden w-3 shrink-0 cursor-col-resize items-stretch justify-center self-stretch py-6 lg:flex"
                  title="Kéo để chỉnh độ rộng thanh bên"
                >
                  <div className="w-0.5 rounded-full bg-transparent transition-colors hover:bg-[var(--accent-primary)]" />
                </div>
              </>
            ) : null}

            {/* Spacious Main Editor & Unclipped Flow Preview */}
            <section className="min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
              {activeNote ? (
                <div className="space-y-4">
                  {/* Note Title + View Switcher + Metadata Toggle */}
                  <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 xl:flex-row xl:items-center xl:justify-between">
                    <input
                      type="text"
                      value={activeNote.title}
                      onChange={(e) => handleFieldChange({ title: e.target.value })}
                      className="min-w-0 flex-1 bg-transparent font-serif text-2xl font-bold text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                      placeholder="Tiêu đề ghi chú..."
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-xs">
                        {(
                          [
                            { id: "editor", label: "Trình soạn Studio" },
                            { id: "split", label: "Chia đôi" },
                            { id: "preview", label: "Đọc thử" }
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setViewMode(tab.id)}
                            className={`rounded-md px-3 py-1 font-medium transition-colors ${
                              viewMode === tab.id
                                ? "bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)] shadow-2xs"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowPublishMeta((prev) => !prev)}
                        className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                          showPublishMeta
                            ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Thuộc tính &amp; Xuất bản</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Tags & Folder Assignment Strip */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                      placeholder="Thẻ phân loại (tags): pkm, architecture..."
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />

                    <label className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-secondary)]">
                      <Folder className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      <select
                        value={activeNote.folderId ?? ""}
                        onChange={(e) =>
                          void handleMoveNoteToFolder(activeNote.id, e.target.value || null)
                        }
                        data-testid="workspace-note-folder-select"
                        aria-label="Thư mục của ghi chú"
                        className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="">Chưa phân loại</option>
                        {folders.map((folder) => (
                          <option key={folder.id} value={folder.id}>
                            {folder.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Optional Studio Publishing Metadata Bar */}
                  {showPublishMeta ? (
                    <div className="grid gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--text-primary)]">
                          Chuyên mục xuất bản
                        </label>
                        <select
                          value={publishCategoryId}
                          onChange={(e) => setPublishCategoryId(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        >
                          {topics.length === 0 ? (
                            <option value="">(Chỉ khả dụng khi kết nối API)</option>
                          ) : (
                            topics.map((topic) =>
                              topic.aspects.map((aspect) => (
                                <optgroup key={aspect.id} label={`${topic.title} › ${aspect.title}`}>
                                  {aspect.categories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                      {cat.title}
                                    </option>
                                  ))}
                                </optgroup>
                              ))
                            )
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--text-primary)]">
                          Slug SEO (tùy chọn)
                        </label>
                        <input
                          type="text"
                          value={publishSlug}
                          onChange={(e) => setPublishSlug(e.target.value)}
                          placeholder="tu-dong-tao-tu-tieu-de"
                          className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--text-primary)]">
                          Trạng thái
                        </label>
                        <select
                          value={publishStatus}
                          onChange={(e) => setPublishStatus(Number(e.target.value) as ArticleStatus)}
                          className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        >
                          <option value={ArticleStatus.Published}>Công khai (Published)</option>
                          <option value={ArticleStatus.Draft}>Bản nháp (Draft)</option>
                        </select>
                      </div>

                      <div className="flex items-end">
                        {canPublishToPortal ? (
                          <button
                            type="button"
                            disabled={publishing || !publishCategoryId}
                            onClick={() => void handlePublishActiveNote()}
                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {publishing ? "Đang xuất bản..." : "Xuất bản lên Thư viện"}
                          </button>
                        ) : (
                          <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                            Đăng nhập quyền Presenter hoặc Host để xuất bản trực tiếp lên Thư viện.
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-2 lg:col-span-4">
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--text-primary)]">
                          Tóm tắt ngắn (Summary)
                        </label>
                        <input
                          type="text"
                          value={publishSummary}
                          onChange={(e) => setPublishSummary(e.target.value)}
                          placeholder="Mô tả ngắn gọn nội dung khi xuất bản lên Thư viện bài viết..."
                          className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : null}

                  {/* Studio-grade TipTap WYSIWYG / Split / Unclipped Flow Preview */}
                  {viewMode === "editor" ? (
                    <TipTapMarkdownEditor
                      documentKey={activeNote.id}
                      value={activeNote.markdownContent}
                      onChange={(nextMd) => handleFieldChange({ markdownContent: nextMd })}
                    />
                  ) : viewMode === "split" ? (
                    <div className="grid gap-5 xl:grid-cols-2">
                      <TipTapMarkdownEditor
                        documentKey={activeNote.id}
                        value={activeNote.markdownContent}
                        onChange={(nextMd) => handleFieldChange({ markdownContent: nextMd })}
                        defaultMode="markdown"
                        hidePreviewTab
                      />
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6">
                        <RichContentRenderer
                          markdown={activeNote.markdownContent}
                          apiBaseUrl={webApiClient.getBaseUrl()}
                          downgradeH1
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="mx-auto max-w-[72ch] py-4">
                      <RichContentRenderer
                        markdown={activeNote.markdownContent}
                        apiBaseUrl={webApiClient.getBaseUrl()}
                        downgradeH1
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-16 text-center text-sm text-[var(--text-muted)]">
                  Hãy chọn hoặc tạo một ghi chú mới để bắt đầu.
                </div>
              )}
            </section>

            {/* Right Inspector */}
            {showInspector ? (
              <aside className="mt-4 w-full shrink-0 space-y-4 lg:mt-0 lg:ml-4 lg:w-72">
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Link2 className="h-4 w-4 text-[var(--accent-primary)]" />
                    Liên kết đi ({outgoingLinks.length})
                  </h2>
                  {outgoingLinks.length === 0 ? (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Dùng cú pháp <code className="rounded bg-[var(--bg-subtle)] px-1">[[Tên ghi chú]]</code> để liên kết hai chiều.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-1.5 text-xs">
                      {outgoingLinks.map((edge) => {
                        const targetNote = noteKeyMap.get(edge.targetNormalized);
                        return (
                          <li key={edge.id}>
                            {targetNote ? (
                              <button
                                type="button"
                                onClick={() => selectNote(targetNote)}
                                className="flex w-full items-center justify-between rounded-lg bg-[var(--accent-soft)] px-2.5 py-2 text-left font-medium text-[var(--accent-primary)] hover:opacity-90"
                              >
                                <span className="truncate">{edge.targetLabel}</span>
                                <span className="text-[11px]">Mở →</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleCreateNote(edge.targetLabel)}
                                className="flex w-full items-center justify-between rounded-lg border border-dashed border-amber-400/70 bg-amber-50 px-2.5 py-2 text-left font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                              >
                                <span className="truncate">{edge.targetLabel}</span>
                                <span className="text-[11px]">+ Tạo</span>
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <ArrowLeftRight className="h-4 w-4 text-[var(--accent-primary)]" />
                    Liên kết ngược ({backlinks.length})
                  </h2>
                  {backlinks.length === 0 ? (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Chưa có ghi chú nào trỏ về trang này.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-xs">
                      {backlinks.map((edge) => {
                        const sourceNote = notes.find((n) => n.id === edge.sourceNoteId);
                        return (
                          <li
                            key={edge.id}
                            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => sourceNote && selectNote(sourceNote)}
                              className="font-semibold text-[var(--accent-primary)] hover:underline"
                            >
                              {edge.sourceTitle}
                            </button>
                            <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                              {edge.contextSnippet}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs">
                  <h2 className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Database className="h-4 w-4" />
                    Thống kê kho cục bộ
                  </h2>
                  <dl className="mt-3 space-y-1.5 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <dt className="text-[var(--text-muted)]">Ghi chú đã lưu</dt>
                      <dd className="font-bold text-[var(--text-primary)]">{stats.noteCount}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[var(--text-muted)]">Liên kết đồ thị</dt>
                      <dd className="font-bold text-[var(--text-primary)]">{stats.wikiLinkCount}</dd>
                    </div>
                  </dl>
                </section>
              </aside>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
