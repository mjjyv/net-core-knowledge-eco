"use client";

import type { PkmVaultRepository } from "@ecosystem/pkm-core";
import * as Y from "yjs";
import { getPkmVaultForUser } from "@/lib/pkm-vault";

/**
 * Cầu nối Yjs CRDT kết hợp IndexedDB `crdt_yjs_updates` (Offline-First)
 * và SignalR CollaborationHub Binary Relay (SyncStep1 / SyncStep2 / Update).
 */
export class CollaborativeYjsSession {
  public readonly doc: Y.Doc;
  private readonly yText: Y.Text;
  private readonly noteId: string;
  private readonly vault: PkmVaultRepository;
  private readonly onLocalBinaryUpdate: (update: Uint8Array) => void;
  private readonly onTextChanged: (nextText: string) => void;
  private disposed = false;

  constructor(options: {
    noteId: string;
    userId?: string | null;
    onLocalBinaryUpdate: (update: Uint8Array) => void;
    onTextChanged: (nextText: string) => void;
  }) {
    this.doc = new Y.Doc();
    this.yText = this.doc.getText("markdown");
    this.noteId = options.noteId;
    this.vault = getPkmVaultForUser(options.userId);
    this.onLocalBinaryUpdate = options.onLocalBinaryUpdate;
    this.onTextChanged = options.onTextChanged;

    this.doc.on("update", (update: Uint8Array, origin: unknown) => {
      if (this.disposed) return;

      if (origin === "local") {
        void this.vault.appendCrdtUpdate(this.noteId, update).catch(() => {
          /* ignore IndexedDB unavailable */
        });
        this.onLocalBinaryUpdate(update);
      }

      if (origin !== "local") {
        this.onTextChanged(this.yText.toString());
      }
    });
  }

  public getText(): string {
    return this.yText.toString();
  }

  /**
   * Nạp trạng thái CRDT ban đầu từ bộ đệm phòng trên máy chủ hoặc khởi tạo một lần duy nhất
   * từ phía Leader (tránh hai client cùng tự chèn fallback gây trùng lặp nội dung).
   */
  public async hydrate(
    serverBufferedUpdates: Uint8Array[],
    fallbackText: string,
    canSeed = true
  ): Promise<string> {
    if (serverBufferedUpdates.length > 0) {
      for (const remoteUpdate of serverBufferedUpdates) {
        if (remoteUpdate.length > 0) {
          Y.applyUpdate(this.doc, remoteUpdate, "hydrate");
        }
      }
    } else if (canSeed) {
      try {
        const offlineUpdates = await this.vault.getCrdtUpdates(this.noteId);
        for (const rec of offlineUpdates) {
          if (rec.updateBytes.length > 0) {
            Y.applyUpdate(this.doc, rec.updateBytes, "hydrate");
          }
        }
      } catch {
        /* ignore IndexedDB unavailable */
      }
    }

    if (this.yText.length === 0 && fallbackText && canSeed) {
      this.doc.transact(() => {
        this.yText.insert(0, fallbackText);
      }, "seed");
      const seededSnapshot = Y.encodeStateAsUpdate(this.doc);
      if (seededSnapshot.length > 0) {
        this.onLocalBinaryUpdate(seededSnapshot);
      }
    }

    const current = this.yText.toString();
    this.onTextChanged(current);
    return current;
  }

  public applyLocalText(nextText: string): void {
    const current = this.yText.toString();
    if (current === nextText) {
      return;
    }

    let prefixLen = 0;
    const minLen = Math.min(current.length, nextText.length);
    while (prefixLen < minLen && current[prefixLen] === nextText[prefixLen]) {
      prefixLen++;
    }

    let curEnd = current.length;
    let nextEnd = nextText.length;
    while (curEnd > prefixLen && nextEnd > prefixLen && current[curEnd - 1] === nextText[nextEnd - 1]) {
      curEnd--;
      nextEnd--;
    }

    const deleteCount = curEnd - prefixLen;
    const insertSlice = nextText.slice(prefixLen, nextEnd);

    this.doc.transact(() => {
      if (deleteCount > 0) {
        this.yText.delete(prefixLen, deleteCount);
      }
      if (insertSlice.length > 0) {
        this.yText.insert(prefixLen, insertSlice);
      }
    }, "local");
  }

  public applyRemoteUpdate(update: Uint8Array): void {
    if (update.length === 0 || this.disposed) return;
    Y.applyUpdate(this.doc, update, "remote");
  }

  public encodeStateVector(): Uint8Array {
    return Y.encodeStateVector(this.doc);
  }

  public encodeDiffForPeer(remoteStateVector: Uint8Array): Uint8Array {
    return Y.encodeStateAsUpdate(this.doc, remoteStateVector);
  }

  public destroy(): void {
    this.disposed = true;
    this.doc.destroy();
  }
}
