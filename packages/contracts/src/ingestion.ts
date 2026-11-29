import type { ArticleStatus, IngestionTaskState } from "./enums";

export interface YouTubeIngestionRequestDto {
  videoUrl: string;
  categoryId: string;
  title?: string | null;
  summary?: string | null;
  languageCode?: string;
  status?: ArticleStatus;
  timestampIntervalSeconds?: number;
  tags?: string[];
  rawSubtitleContent?: string | null;
}

export interface YouTubeIngestionAcceptedDto {
  taskId: string;
  videoId: string;
  status: IngestionTaskState;
  statusUrl: string;
  enqueuedAtUtc: string;
}

export interface YouTubeIngestionTaskStatusDto {
  taskId: string;
  videoId: string;
  sourceUrl: string;
  categoryId: string;
  status: IngestionTaskState;
  articleId?: string | null;
  articleSlug?: string | null;
  errorMessage?: string | null;
  createdAtUtc: string;
  startedAtUtc?: string | null;
  completedAtUtc?: string | null;
}
