import type { SessionStatus, UserRole } from "./enums";

export interface ClassroomSessionCreateDto {
  articleId?: string | null;
  articleUrl?: string | null;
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

export interface SessionParticipantResponseDto {
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  roleName: string;
  canInteract: boolean;
  permissionExpiresAtUtc?: string | null;
  joinedAtUtc: string;
}

export interface ClassroomSessionResponseDto {
  id: string;
  hostId: string;
  hostName: string;
  articleId?: string | null;
  roomCode: string;
  hasPassword?: boolean;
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
  activeParticipantCount?: number;
  createdAt: string;
}

export interface ClassroomSessionDetailResponseDto extends ClassroomSessionResponseDto {
  participants: SessionParticipantResponseDto[];
}
