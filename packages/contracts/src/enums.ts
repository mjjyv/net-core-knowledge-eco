/**
 * Enum trạng thái xuất bản của Bài viết (khớp với Ecosystem.Domain.Enums.ArticleStatus).
 */
export enum ArticleStatus {
  Draft = 0,
  Published = 1,
  Archived = 2
}

/**
 * Enum trạng thái vòng đời phiên lớp học trực tuyến (khớp với Ecosystem.Domain.Enums.SessionStatus).
 */
export enum SessionStatus {
  Scheduled = 0,
  Active = 1,
  Completed = 2,
  Cancelled = 3
}

/**
 * Enum vai trò người dùng dạng số (khớp với Ecosystem.Domain.Enums.UserRole).
 */
export enum UserRole {
  Audience = 0,
  Presenter = 1,
  Host = 2
}

/**
 * Tên vai trò dạng chuỗi dùng trong UserResponseDto.Role và JWT Claims.
 */
export type UserRoleName = "Audience" | "Presenter" | "Host";

/**
 * Enum trạng thái xét duyệt vào phòng học của thành viên (khớp với Ecosystem.Domain.Enums.ParticipantAdmissionStatus).
 */
export enum ParticipantAdmissionStatus {
  Pending = 0,
  Approved = 1,
  Rejected = 2
}

/**
 * Enum trạng thái hàng đợi nạp nội dung YouTube (khớp với Ecosystem.Application.DTOs.IngestionTaskState).
 */
export enum IngestionTaskState {
  Queued = 0,
  Processing = 1,
  Completed = 2,
  Failed = 3
}
