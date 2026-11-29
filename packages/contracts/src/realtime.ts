export interface CursorPositionDto {
  articleId: string;
  x: number;
  y: number;
  blockPercent: number;
  nodeId?: string | null;
  relativeX: number;
  relativeY: number;
  blockId?: string | null;
  selectionStart?: number | null;
  selectionEnd?: number | null;
  roomCode?: string | null;
}

export interface UserCursorDto {
  connectionId: string;
  userId: string;
  username: string;
  articleId: string;
  x: number;
  y: number;
  blockPercent: number;
  nodeId?: string | null;
  relativeX: number;
  relativeY: number;
  blockId?: string | null;
  selectionStart?: number | null;
  selectionEnd?: number | null;
  updatedAtUtc: string;
}

export interface FloatingMessageDto {
  messageId: string;
  articleId: string;
  userId: string;
  username: string;
  content: string;
  anchorBlockId?: string | null;
  offsetY: number;
  ttlSeconds: number;
  sentAtUtc: string;
}

export interface SlideStateDto {
  roomCode: string;
  articleId?: string | null;
  slideIndex: number;
  sectionAnchor?: string | null;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface HandRaiseNotificationDto {
  roomCode: string;
  userId: string;
  username: string;
  role: string;
  raisedAtUtc: string;
}

export interface ClassroomParticipantDto {
  connectionId: string;
  userId: string;
  username: string;
  role: string;
  roomCode: string;
  canInteract: boolean;
  permissionExpiresAtUtc?: string | null;
  joinedAtUtc: string;
  lastHeartbeatUtc: string;
}

export interface SpotlightStateDto {
  roomCode: string;
  isSpotlightActive: boolean;
  activeBlockId?: string | null;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface InteractivePermissionDto {
  roomCode: string;
  userId: string;
  username: string;
  canInteract: boolean;
  durationSeconds: number;
  expiresAtUtc?: string | null;
}
