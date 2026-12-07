import "fake-indexeddb/auto";
import type { ArticleBundleDto } from "@ecosystem/contracts";
import { describe, expect, it } from "vitest";
import {
  PkmVaultRepository,
  extractWikiLinks,
  formatNoteAsMarkdownFile,
  normalizeNoteKey,
  searchVaultNotes
} from "../src";

describe("@ecosystem/pkm-core", () => {
  it("extracts [[WikiLinks]] with aliases/headings and ignores code blocks", () => {
    const md = [
      "Xem bài [[Clean Architecture]] và [[SignalR Realtime|Hệ thống Realtime]].",
      "Liên kết tới mục cụ thể: [[PostgreSQL & SQLite#FTS5|Full Text]].",
      "```ts",
      "const ignored = '[[Should Not Extract]]';",
      "```",
      "Và inline code `[[Also Ignored]]`."
    ].join("\n");

    const links = extractWikiLinks(md);
    expect(links.map((l) => l.targetNormalized)).toEqual([
      "clean-architecture",
      "signalr-realtime",
      "postgresql-sqlite"
    ]);
    expect(links[1]?.alias).toBe("Hệ thống Realtime");
    expect(links[2]?.heading).toBe("FTS5");
  });

  it("performs Vietnamese diacritic-insensitive client full-text search", () => {
    const now = new Date().toISOString();
    const notes = [
      {
        id: "n1",
        slug: "kien-truc-clean",
        title: "Kiến Trúc Clean Architecture",
        markdownContent: "Nội dung chi tiết về Repository và UnitOfWork.",
        tags: ["dotnet"],
        contentSha256: "abc",
        sourceType: "local" as const,
        createdAtUtc: now,
        updatedAtUtc: now
      },
      {
        id: "n2",
        slug: "ghi-chu-khac",
        title: "Ghi chú khác",
        markdownContent: "Nhắc nhẹ tới clean architecture ở cuối đoạn.",
        tags: ["notes"],
        contentSha256: "def",
        sourceType: "local" as const,
        createdAtUtc: now,
        updatedAtUtc: now
      }
    ];

    const results = searchVaultNotes(notes, "kien truc clean");
    expect(results.length).toBe(2);
    expect(results[0]?.note.id).toBe("n1");
  });

  it("persists vault_notes, indexes wiki_links_index, resolves backlinks, and stores crdt_yjs_updates", async () => {
    const repo = new PkmVaultRepository(`test_pkm_${Date.now()}_${Math.random()}`);

    const targetNote = await repo.saveNote({
      id: "note-target",
      title: "Clean Architecture",
      markdownContent: "# Clean Architecture\n\nTách biệt tầng Domain.",
      tags: ["arch"],
      sourceType: "local"
    });

    await repo.saveNote({
      id: "note-source",
      title: "Tóm tắt bài học",
      markdownContent: "Áp dụng [[Clean Architecture]] kết hợp [[Missing Note]].",
      tags: ["summary"],
      sourceType: "local"
    });

    await repo.appendCrdtUpdate("note-target", new Uint8Array([1, 2, 3, 4]));

    const backlinks = await repo.getBacklinks(targetNote);
    expect(backlinks.length).toBe(1);
    expect(backlinks[0]?.sourceNoteId).toBe("note-source");
    expect(backlinks[0]?.contextSnippet).toContain("[[Clean Architecture]]");

    const crdt = await repo.getCrdtUpdates("note-target");
    expect(crdt.length).toBe(1);
    expect(Array.from(crdt[0]!.updateBytes)).toEqual([1, 2, 3, 4]);

    const stats = await repo.getStats();
    expect(stats).toEqual({
      noteCount: 2,
      wikiLinkCount: 2,
      crdtUpdateCount: 1
    });

    await repo.deleteNote("note-source");
    const afterDeleteStats = await repo.getStats();
    expect(afterDeleteStats).toEqual({
      noteCount: 1,
      wikiLinkCount: 0,
      crdtUpdateCount: 1
    });
  });

  it("imports ArticleBundleDto from Portal and formats YAML Frontmatter", async () => {
    const repo = new PkmVaultRepository(`test_bundle_${Date.now()}_${Math.random()}`);
    const bundle: ArticleBundleDto = {
      articleId: "11111111-1111-1111-1111-111111111111",
      title: "SignalR Realtime",
      slug: "signalr-realtime",
      markdownContent: "# SignalR\n\nKết nối tới [[MessagePack Protocol]].",
      categoryPath: "dotnet/realtime",
      deepLink: "ecosystem://article/11111111-1111-1111-1111-111111111111",
      contentSha256: "sha256-portal-sample",
      tags: ["signalr"],
      attachments: [],
      blocks: [],
      exportedAt: new Date().toISOString()
    };

    const saved = await repo.saveArticleBundle(bundle);
    expect(saved.sourceType).toBe("portal");
    expect(saved.contentSha256).toBe("sha256-portal-sample");
    expect(normalizeNoteKey(saved.title)).toBe("signalr-realtime");

    const exportedMd = formatNoteAsMarkdownFile(saved);
    expect(exportedMd).toContain("contentSha256: \"sha256-portal-sample\"");
    expect(exportedMd).toContain("# SignalR");
  });

  it("creates, renames, assigns notes to, and deletes folders without losing notes", async () => {
    const repo = new PkmVaultRepository(`test_folders_${Date.now()}_${Math.random()}`);

    const folder = await repo.createFolder("Hệ thống phân tán");
    expect(folder.name).toBe("Hệ thống phân tán");

    const renamed = await repo.renameFolder(folder.id, "Kiến trúc Backend");
    expect(renamed?.name).toBe("Kiến trúc Backend");

    const note = await repo.saveNote({
      id: "note-in-folder",
      title: "Ghi chú trong thư mục",
      markdownContent: "# Test",
      tags: ["arch"],
      sourceType: "local",
      folderId: folder.id
    });
    expect(note.folderId).toBe(folder.id);

    const folders = await repo.listFolders();
    expect(folders.map((f) => f.name)).toEqual(["Kiến trúc Backend"]);

    await repo.deleteFolder(folder.id);
    expect(await repo.listFolders()).toEqual([]);

    const noteAfterDelete = await repo.getNoteById("note-in-folder");
    expect(noteAfterDelete).not.toBeNull();
    expect(noteAfterDelete?.folderId).toBeNull();
  });
});
