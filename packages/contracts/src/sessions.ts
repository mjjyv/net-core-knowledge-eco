import type { SessionStatus, UserRole } from "./enums";

export interface ClassroomSessionCreateDto {
  articleId?: string | null;
  roomCode?: string | null;
  title: string;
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
  title: string;
  status: SessionStatus;
  statusName: string;
  isSpotlightActive: boolean;
  activeBlockId?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  participantCount: number;
  createdAt: string;
}

export interface ClassroomSessionDetailResponseDto extends ClassroomSessionResponseDto {
  participants: SessionParticipantResponseDto[];
}
