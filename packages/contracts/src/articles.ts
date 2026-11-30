import type { PaginationParams } from "./common";
import type { ArticleStatus } from "./enums";

export interface ArticleBlockDto {
  blockId: string;
  blockType: string;
  sequenceOrder: number;
  contentPreview: string;
}

export interface ArticleAttachmentLinkDto {
  fileName: string;
  downloadUrl: string;
}

export interface ArticleCreateDto {
  categoryId: string;
  authorId?: string | null;
  title: string;
  slug?: string | null;
  summary?: string;
  markdownContent: string;
  status?: ArticleStatus;
  readingTimeMinutes?: number | null;
  tags?: string[];
}

export interface ArticleUpdateDto {
  categoryId: string;
  title: string;
  slug?: string | null;
  summary?: string;
  markdownContent: string;
  status?: ArticleStatus;
  readingTimeMinutes?: number | null;
  tags?: string[];
  concurrencyToken?: string | null;
}

export interface ArticleResponseDto {
  id: string;
  categoryId: string;
  categoryTitle: string;
  categorySlug: string;
  topicId?: string;
  topicTitle?: string;
  topicSlug?: string;
  aspectId?: string;
  aspectTitle?: string;
  aspectSlug?: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorRole?: string;
  title: string;
  slug: string;
  summary: string;
  status: ArticleStatus;
  statusName: string;
  viewCount: number;
  likeCount?: number;
  readingTimeMinutes: number;
  wordCount?: number;
  hasMath?: boolean;
  hasDiagrams?: boolean;
  tags: string[];
  createdAt: string;
  updatedAt?: string | null;
}

export interface ArticleDetailResponseDto extends ArticleResponseDto {
  markdownContent: string;
  topicId: string;
  topicTitle: string;
  topicSlug: string;
  aspectId: string;
  aspectTitle: string;
  aspectSlug: string;
  contentSha256: string;
  concurrencyToken: string;
  blocks: ArticleBlockDto[];
}

export interface ArticleBundleDto {
  articleId: string;
  title: string;
  slug: string;
  markdownContent: string;
  categoryPath: string;
  deepLink: string;
  contentSha256: string;
  tags: string[];
  attachments: ArticleAttachmentLinkDto[];
  blocks: ArticleBlockDto[];
  exportedAt: string;
}

export interface ArticleLikeResponseDto {
  articleId: string;
  likeCount: number;
  liked: boolean;
}

export interface ArticleFilterQuery extends PaginationParams {
  categoryId?: string;
  aspectId?: string;
  topicId?: string;
  authorId?: string;
  status?: ArticleStatus;
}
