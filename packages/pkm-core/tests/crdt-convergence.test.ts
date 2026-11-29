import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { PkmVaultRepository } from "../src";

describe("@ecosystem/pkm-core Yjs CRDT Offline -> Online Convergence", () => {
  it("persists offline Yjs updates in IndexedDB and converges concurrent peers via SyncStep1/SyncStep2", async () => {
    const repo = new PkmVaultRepository(`test_crdt_${Date.now()}_${Math.random()}`);
    const noteId = "collab-doc-1";

    // Khởi tạo tài liệu gốc chung ở trạng thái ban đầu
    const seedDoc = new Y.Doc();
    seedDoc.getText("markdown").insert(0, "Header\n");
    const baseState = Y.encodeStateAsUpdate(seedDoc);

    // Peer A và Peer B đều ngoại tuyến (offline) xuất phát từ cùng baseState
    const peerA = new Y.Doc();
    const peerB = new Y.Doc();
    Y.applyUpdate(peerA, baseState);
    Y.applyUpdate(peerB, baseState);

    const bufferedUpdates: Uint8Array[] = [];
    peerA.on("update", (update: Uint8Array) => {
      bufferedUpdates.push(update);
    });

    // Peer A chỉnh sửa khi offline
    peerA.getText("markdown").insert(7, "Line from Peer A\n");
    // Peer B chỉnh sửa đồng thời khi offline
    peerB.getText("markdown").insert(7, "Line from Peer B\n");

    // Lưu các delta nhị phân của Peer A vào IndexedDB crdt_yjs_updates
    for (const u of bufferedUpdates) {
      await repo.appendCrdtUpdate(noteId, u);
    }

    const stored = await repo.getCrdtUpdates(noteId);
    expect(stored.length).toBeGreaterThan(0);

    // Khi online lại: thực hiện giao thức SyncStep1 (StateVector) -> SyncStep2 (Diff Update)
    const svA = Y.encodeStateVector(peerA);
    const svB = Y.encodeStateVector(peerB);

    const diffForA = Y.encodeStateAsUpdate(peerB, svA);
    const diffForB = Y.encodeStateAsUpdate(peerA, svB);

    Y.applyUpdate(peerA, diffForA);
    Y.applyUpdate(peerB, diffForB);

    // Đạt Strong Eventual Consistency (SEC): nội dung hai máy trùng khớp 100%
    const textA = peerA.getText("markdown").toString();
    const textB = peerB.getText("markdown").toString();
    expect(textA).toBe(textB);
    expect(textA).toContain("Line from Peer A");
    expect(textA).toContain("Line from Peer B");
  });
});
