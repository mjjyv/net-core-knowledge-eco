export type VaultNoteSource = "local" | "portal" | "filesystem";

export interface VaultFolderRecord {
  id: string;
  name: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface VaultNoteRecord {
  id: string;
  slug: string;
  title: string;
  markdownContent: string;
  tags: string[];
  contentSha256: string;
  sourceType: VaultNoteSource;
  sourceArticleId?: string | null;
  categoryPath?: string | null;
  filePath?: string | null;
  folderId?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CrdtYjsUpdateRecord {
  id?: number;
  noteId: string;
  updateBytes: Uint8Array;
  createdAtUtc: string;
}

export interface WikiLinkEdgeRecord {
  id: string;
  sourceNoteId: string;
  sourceTitle: string;
  targetNormalized: string;
  targetLabel: string;
  contextSnippet: string;
}

export interface ParsedWikiLink {
  raw: string;
  target: string;
  targetNormalized: string;
  alias?: string;
  heading?: string;
  contextSnippet: string;
}

export interface VaultSearchResult {
  note: VaultNoteRecord;
  score: number;
  snippet: string;
}

export interface VaultStats {
  noteCount: number;
  wikiLinkCount: number;
  crdtUpdateCount: number;
}
