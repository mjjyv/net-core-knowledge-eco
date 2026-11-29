import type { VaultNoteRecord } from "./types";

export interface FsFileHandle {
  kind: "file";
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: string | Uint8Array): Promise<void>;
    close(): Promise<void>;
  }>;
}

export interface FsDirectoryHandle {
  kind: "directory";
  name: string;
  values(): AsyncIterable<FsDirectoryHandle | FsFileHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle>;
}

export interface ImportedMarkdownFile {
  filePath: string;
  title: string;
  markdownContent: string;
}

const IGNORED_DIRS = new Set([".git", "node_modules", ".next", "dist", "bin", "obj"]);

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function"
  );
}

export async function pickLocalVaultDirectory(): Promise<FsDirectoryHandle | null> {
  if (!isFileSystemAccessSupported()) {
    return null;
  }

  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: { mode?: "read" | "readwrite" }) => Promise<FsDirectoryHandle>;
    }
  ).showDirectoryPicker;

  return picker({ mode: "readwrite" });
}

export async function readMarkdownFilesFromDirectory(
  dirHandle: FsDirectoryHandle,
  prefix = ""
): Promise<ImportedMarkdownFile[]> {
  const results: ImportedMarkdownFile[] = [];

  for await (const entry of dirHandle.values()) {
    if (entry.kind === "directory") {
      if (IGNORED_DIRS.has(entry.name)) {
        continue;
      }
      const nested = await readMarkdownFilesFromDirectory(
        entry,
        prefix ? `${prefix}/${entry.name}` : entry.name
      );
      results.push(...nested);
      continue;
    }

    if (entry.kind === "file" && entry.name.toLowerCase().endsWith(".md")) {
      const file = await entry.getFile();
      const rawText = await file.text();
      const cleanBody = stripFrontmatter(rawText);
      const baseTitle = entry.name.replace(/\.md$/i, "");
      const headingMatch = /^#\s+(.+)$/m.exec(cleanBody);
      const title = headingMatch?.[1]?.trim() || baseTitle;

      results.push({
        filePath: prefix ? `${prefix}/${entry.name}` : entry.name,
        title,
        markdownContent: cleanBody
      });
    }
  }

  return results;
}

export function formatNoteAsMarkdownFile(note: VaultNoteRecord): string {
  const tagsYaml =
    note.tags.length > 0
      ? `tags:\n${note.tags.map((t) => `  - "${t.replace(/"/g, '\\"')}"`).join("\n")}`
      : "tags: []";

  return [
    "---",
    `id: "${note.id}"`,
    `title: "${note.title.replace(/"/g, '\\"')}"`,
    `slug: "${note.slug}"`,
    `sourceType: "${note.sourceType}"`,
    `contentSha256: "${note.contentSha256}"`,
    `updatedAtUtc: "${note.updatedAtUtc}"`,
    tagsYaml,
    "---",
    "",
    note.markdownContent.trimEnd(),
    ""
  ].join("\n");
}

export async function writeNoteToDirectory(
  dirHandle: FsDirectoryHandle,
  note: VaultNoteRecord
): Promise<string> {
  const fileName = `${note.slug || note.id}.md`;
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(formatNoteAsMarkdownFile(note));
  await writable.close();
  return fileName;
}

function stripFrontmatter(content: string): string {
  const normalized = content.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return normalized;
  }

  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx < 0) {
    return normalized;
  }

  return normalized.slice(endIdx + 5).trimStart();
}
