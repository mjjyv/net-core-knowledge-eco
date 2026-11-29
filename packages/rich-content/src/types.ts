export type RichBlockType =
  | "heading"
  | "paragraph"
  | "code"
  | "code:mermaid"
  | "code:sandbox"
  | "math"
  | "table"
  | "image"
  | "blockquote"
  | "list"
  | "hr";

export interface ParsedRichBlock {
  blockId: string;
  blockType: RichBlockType;
  sequenceOrder: number;
  raw: string;
  level?: number;
  language?: string;
  code?: string;
  alt?: string;
  src?: string;
  headers?: string[];
  rows?: string[][];
  ordered?: boolean;
  items?: string[];
}

export interface HighlightedToken {
  content: string;
  color?: string;
  fontStyle?: number;
}

export type HighlightedCodeMap = Record<string, HighlightedToken[][]>;

export interface TocHeadingItem {
  blockId: string;
  level: number;
  text: string;
}
