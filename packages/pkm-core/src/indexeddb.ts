import type { ArticleBundleDto } from "@ecosystem/contracts";
import { computeSha256Hex } from "./hash";
import type {
  CrdtYjsUpdateRecord,
  VaultFolderRecord,
  VaultNoteRecord,
  VaultStats,
  WikiLinkEdgeRecord
} from "./types";
import { extractWikiLinks, normalizeNoteKey, resolveBacklinks } from "./wikilinks";

export const PKM_DB_NAME = "the_ecosystem_pkm_v1";
export const PKM_DB_VERSION = 2;

export const STORE_VAULT_NOTES = "vault_notes";
export const STORE_VAULT_FOLDERS = "vault_folders";
export const STORE_CRDT_UPDATES = "crdt_yjs_updates";
export const STORE_WIKI_LINKS = "wiki_links_index";

const LEGACY_STAGING_KEY = "ecosystem_workspace_staging_v1";

function idbReq<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

export function openPkmDb(dbName = PKM_DB_NAME): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB không khả dụng trong môi trường hiện tại."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, PKM_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_VAULT_NOTES)) {
        const notesStore = db.createObjectStore(STORE_VAULT_NOTES, { keyPath: "id" });
        notesStore.createIndex("by_slug", "slug", { unique: false });
        notesStore.createIndex("by_updated", "updatedAtUtc", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_CRDT_UPDATES)) {
        const crdtStore = db.createObjectStore(STORE_CRDT_UPDATES, {
          keyPath: "id",
          autoIncrement: true
        });
        crdtStore.createIndex("by_noteId", "noteId", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_WIKI_LINKS)) {
        const wikiStore = db.createObjectStore(STORE_WIKI_LINKS, { keyPath: "id" });
        wikiStore.createIndex("by_sourceNoteId", "sourceNoteId", { unique: false });
        wikiStore.createIndex("by_targetNormalized", "targetNormalized", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_VAULT_FOLDERS)) {
        const folderStore = db.createObjectStore(STORE_VAULT_FOLDERS, { keyPath: "id" });
        folderStore.createIndex("by_name", "name", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Không thể mở IndexedDB Vault."));
  });
}

export class PkmVaultRepository {
  private readonly dbName: string;

  constructor(dbName = PKM_DB_NAME) {
    this.dbName = dbName;
  }

  public async listNotes(): Promise<VaultNoteRecord[]> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_VAULT_NOTES, "readonly");
      const all = await idbReq(tx.objectStore(STORE_VAULT_NOTES).getAll());
      return (all as VaultNoteRecord[]).sort((a, b) =>
        b.updatedAtUtc.localeCompare(a.updatedAtUtc)
      );
    } finally {
      db.close();
    }
  }

  public async getNoteById(id: string): Promise<VaultNoteRecord | null> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_VAULT_NOTES, "readonly");
      const found = await idbReq(tx.objectStore(STORE_VAULT_NOTES).get(id));
      return (found as VaultNoteRecord | undefined) ?? null;
    } finally {
      db.close();
    }
  }

  /**
   * Lưu hoặc cập nhật ghi chú trong `vault_notes` đồng thời tái lập chỉ mục cạnh `wiki_links_index` trong cùng 1 transaction.
   */
  public async saveNote(
    input: Omit<VaultNoteRecord, "contentSha256" | "slug" | "createdAtUtc" | "updatedAtUtc"> & {
      slug?: string;
      contentSha256?: string;
      createdAtUtc?: string;
      updatedAtUtc?: string;
    }
  ): Promise<VaultNoteRecord> {
    const now = new Date().toISOString();
    const sha256 = input.contentSha256 || (await computeSha256Hex(input.markdownContent));
    const slug = input.slug?.trim() || normalizeNoteKey(input.title) || `note-${input.id.slice(0, 8)}`;

    const record: VaultNoteRecord = {
      id: input.id,
      slug,
      title: input.title.trim() || "Ghi chú chưa đặt tên",
      markdownContent: input.markdownContent,
      tags: input.tags,
      contentSha256: sha256,
      sourceType: input.sourceType,
      sourceArticleId: input.sourceArticleId ?? null,
      categoryPath: input.categoryPath ?? null,
      filePath: input.filePath ?? null,
      folderId: input.folderId ?? null,
      createdAtUtc: input.createdAtUtc ?? now,
      updatedAtUtc: input.updatedAtUtc ?? now
    };

    const parsedLinks = extractWikiLinks(record.markdownContent);
    const db = await openPkmDb(this.dbName);

    try {
      const tx = db.transaction([STORE_VAULT_NOTES, STORE_WIKI_LINKS], "readwrite");
      const notesStore = tx.objectStore(STORE_VAULT_NOTES);
      const wikiStore = tx.objectStore(STORE_WIKI_LINKS);

      notesStore.put(record);

      // Xóa các cạnh cũ xuất phát từ ghi chú này rồi ghi cạnh mới
      const sourceIndex = wikiStore.index("by_sourceNoteId");
      const oldKeys = await idbReq(sourceIndex.getAllKeys(record.id));
      for (const key of oldKeys) {
        wikiStore.delete(key);
      }

      for (const link of parsedLinks) {
        const edge: WikiLinkEdgeRecord = {
          id: `${record.id}::${link.targetNormalized}`,
          sourceNoteId: record.id,
          sourceTitle: record.title,
          targetNormalized: link.targetNormalized,
          targetLabel: link.target,
          contextSnippet: link.contextSnippet
        };
        wikiStore.put(edge);
      }

      await txDone(tx);
      return record;
    } finally {
      db.close();
    }
  }

  public async saveArticleBundle(bundle: ArticleBundleDto): Promise<VaultNoteRecord> {
    const existing = await this.getNoteById(bundle.articleId);
    return this.saveNote({
      id: bundle.articleId,
      slug: bundle.slug,
      title: bundle.title,
      markdownContent: bundle.markdownContent,
      tags: bundle.tags ?? [],
      contentSha256: bundle.contentSha256,
      sourceType: "portal",
      sourceArticleId: bundle.articleId,
      categoryPath: bundle.categoryPath,
      folderId: existing?.folderId ?? null,
      createdAtUtc: existing?.createdAtUtc ?? bundle.exportedAt,
      updatedAtUtc: new Date().toISOString()
    });
  }

  public async listFolders(): Promise<VaultFolderRecord[]> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_VAULT_FOLDERS, "readonly");
      const all = await idbReq(tx.objectStore(STORE_VAULT_FOLDERS).getAll());
      return (all as VaultFolderRecord[]).sort((a, b) =>
        a.name.localeCompare(b.name, "vi", { sensitivity: "base" })
      );
    } finally {
      db.close();
    }
  }

  public async createFolder(name: string, id?: string): Promise<VaultFolderRecord> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("Tên thư mục không được để trống.");
    }
    const now = new Date().toISOString();
    const record: VaultFolderRecord = {
      id:
        id ??
        (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `folder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      name: trimmed,
      createdAtUtc: now,
      updatedAtUtc: now
    };

    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_VAULT_FOLDERS, "readwrite");
      tx.objectStore(STORE_VAULT_FOLDERS).put(record);
      await txDone(tx);
      return record;
    } finally {
      db.close();
    }
  }

  public async renameFolder(folderId: string, newName: string): Promise<VaultFolderRecord | null> {
    const trimmed = newName.trim();
    if (!trimmed) {
      throw new Error("Tên thư mục không được để trống.");
    }

    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_VAULT_FOLDERS, "readwrite");
      const store = tx.objectStore(STORE_VAULT_FOLDERS);
      const existing = (await idbReq(store.get(folderId))) as VaultFolderRecord | undefined;
      if (!existing) {
        return null;
      }
      const updated: VaultFolderRecord = {
        ...existing,
        name: trimmed,
        updatedAtUtc: new Date().toISOString()
      };
      store.put(updated);
      await txDone(tx);
      return updated;
    } finally {
      db.close();
    }
  }

  /**
   * Xóa thư mục và tự động đưa toàn bộ ghi chú bên trong về gốc (folderId = null) để không mất dữ liệu.
   */
  public async deleteFolder(folderId: string): Promise<void> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction([STORE_VAULT_FOLDERS, STORE_VAULT_NOTES], "readwrite");
      tx.objectStore(STORE_VAULT_FOLDERS).delete(folderId);

      const notesStore = tx.objectStore(STORE_VAULT_NOTES);
      const allNotes = (await idbReq(notesStore.getAll())) as VaultNoteRecord[];
      const now = new Date().toISOString();
      for (const note of allNotes) {
        if (note.folderId === folderId) {
          notesStore.put({ ...note, folderId: null, updatedAtUtc: now });
        }
      }

      await txDone(tx);
    } finally {
      db.close();
    }
  }

  public async moveNoteToFolder(noteId: string, folderId: string | null): Promise<VaultNoteRecord | null> {
    const existing = await this.getNoteById(noteId);
    if (!existing) {
      return null;
    }
    return this.saveNote({
      ...existing,
      folderId: folderId ?? null,
      updatedAtUtc: new Date().toISOString()
    });
  }

  public async deleteNote(noteId: string): Promise<void> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(
        [STORE_VAULT_NOTES, STORE_WIKI_LINKS, STORE_CRDT_UPDATES],
        "readwrite"
      );
      tx.objectStore(STORE_VAULT_NOTES).delete(noteId);

      const wikiStore = tx.objectStore(STORE_WIKI_LINKS);
      const wikiKeys = await idbReq(wikiStore.index("by_sourceNoteId").getAllKeys(noteId));
      for (const k of wikiKeys) {
        wikiStore.delete(k);
      }

      const crdtStore = tx.objectStore(STORE_CRDT_UPDATES);
      const crdtKeys = await idbReq(crdtStore.index("by_noteId").getAllKeys(noteId));
      for (const k of crdtKeys) {
        crdtStore.delete(k);
      }

      await txDone(tx);
    } finally {
      db.close();
    }
  }

  public async getOutgoingLinks(noteId: string): Promise<WikiLinkEdgeRecord[]> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_WIKI_LINKS, "readonly");
      const edges = await idbReq(
        tx.objectStore(STORE_WIKI_LINKS).index("by_sourceNoteId").getAll(noteId)
      );
      return edges as WikiLinkEdgeRecord[];
    } finally {
      db.close();
    }
  }

  public async getBacklinks(targetNote: VaultNoteRecord): Promise<WikiLinkEdgeRecord[]> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_WIKI_LINKS, "readonly");
      const allEdges = (await idbReq(
        tx.objectStore(STORE_WIKI_LINKS).getAll()
      )) as WikiLinkEdgeRecord[];
      return resolveBacklinks(targetNote, allEdges);
    } finally {
      db.close();
    }
  }

  public async appendCrdtUpdate(noteId: string, updateBytes: Uint8Array): Promise<void> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_CRDT_UPDATES, "readwrite");
      const record: CrdtYjsUpdateRecord = {
        noteId,
        updateBytes,
        createdAtUtc: new Date().toISOString()
      };
      tx.objectStore(STORE_CRDT_UPDATES).add(record);
      await txDone(tx);
    } finally {
      db.close();
    }
  }

  public async getCrdtUpdates(noteId: string): Promise<CrdtYjsUpdateRecord[]> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(STORE_CRDT_UPDATES, "readonly");
      const list = await idbReq(
        tx.objectStore(STORE_CRDT_UPDATES).index("by_noteId").getAll(noteId)
      );
      return list as CrdtYjsUpdateRecord[];
    } finally {
      db.close();
    }
  }

  public async getStats(): Promise<VaultStats> {
    const db = await openPkmDb(this.dbName);
    try {
      const tx = db.transaction(
        [STORE_VAULT_NOTES, STORE_WIKI_LINKS, STORE_CRDT_UPDATES],
        "readonly"
      );
      const [noteCount, wikiLinkCount, crdtUpdateCount] = await Promise.all([
        idbReq(tx.objectStore(STORE_VAULT_NOTES).count()),
        idbReq(tx.objectStore(STORE_WIKI_LINKS).count()),
        idbReq(tx.objectStore(STORE_CRDT_UPDATES).count())
      ]);
      return { noteCount, wikiLinkCount, crdtUpdateCount };
    } finally {
      db.close();
    }
  }

  /**
   * Di trú dữ liệu lưu tạm từ Phase 20 (localStorage) sang IndexedDB vault_notes.
   */
  public async migrateLegacyLocalStorage(storage?: Storage): Promise<number> {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!store) {
      return 0;
    }

    const raw = store.getItem(LEGACY_STAGING_KEY);
    if (!raw) {
      return 0;
    }

    try {
      const map = JSON.parse(raw) as Record<
        string,
        { bundle?: ArticleBundleDto }
      >;
      let migrated = 0;
      for (const entry of Object.values(map)) {
        if (entry?.bundle) {
          await this.saveArticleBundle(entry.bundle);
          migrated++;
        }
      }
      store.removeItem(LEGACY_STAGING_KEY);
      return migrated;
    } catch {
      return 0;
    }
  }
}
