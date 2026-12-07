import type { ParticipantAdmissionStatus, SessionStatus, UserRole } from "./enums";

export interface ClassroomSessionCreateDto {
  articleId?: string | null;
  articleUrl?: string | null;
  articleIds?: string[] | null;
  articleUrls?: string[] | null;
  roomCode?: string | null;
  roomPasscode?: string | null;
  title: string;
  durationMinutes?: number;
  startImmediately?: boolean;
}

export interface SpotlightUpdateDto {
  isSpotlightActive: boolean;
  activeBlockId?: string | null;
}

export interface GrantInteractionDto {
  userId: string;
  canInteract?: boolean;
  durationSeconds?: number;
}

export interface RespondAdmissionDto {
  userId: string;
  approve: boolean;
}

export interface AddClassroomArticleDto {
  articleId?: string | null;
  articleUrl?: string | null;
  makeActive?: boolean;
}

export interface SetActiveClassroomArticleDto {
  articleId: string;
}

export interface ClassroomArticleItemDto {
  id: string;
  title: string;
  slug: string;
  summary: string;
  readingTimeMinutes: number;
}

export interface SessionParticipantResponseDto {
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  roleName: string;
  admissionStatus?: ParticipantAdmissionStatus;
  admissionStatusName?: "Pending" | "Approved" | "Rejected" | string;
  canInteract: boolean;
  permissionExpiresAtUtc?: string | null;
  joinedAtUtc: string;
}

export interface ClassroomSessionResponseDto {
  id: string;
  hostId: string;
  hostName: string;
  articleId?: string | null;
  articleCount?: number;
  roomCode: string;
  hasPassword?: boolean;
  requiresHostApproval?: boolean;
  roomPasscode?: string | null;
  title: string;
  status: SessionStatus;
  statusName: string;
  isSpotlightActive: boolean;
  activeBlockId?: string | null;
  durationMinutes?: number;
  startedAt?: string | null;
  expiresAtUtc?: string | null;
  endedAt?: string | null;
  participantCount: number;
  pendingParticipantCount?: number;
  activeParticipantCount?: number;
  createdAt: string;
}

export interface ClassroomSessionDetailResponseDto extends ClassroomSessionResponseDto {
  participants: SessionParticipantResponseDto[];
  articles?: ClassroomArticleItemDto[];
}
