using System.ComponentModel.DataAnnotations;

namespace Ecosystem.Application.DTOs;

/// <summary>
/// Tọa độ con trỏ thời gian thực do client gửi lên CollaborationHub (Phase 14 &amp; Phase 17A).
/// Hỗ trợ neo tọa độ tương đối theo khối DOM (RelativeX, RelativeY in [0.0, 1.0]) và vùng bôi đen.
/// </summary>
public class CursorPositionDto
{
    [Required]
    public string ArticleId { get; set; } = string.Empty;

    public double X { get; set; }
    public double Y { get; set; }
    public double BlockPercent { get; set; }
    public string? NodeId { get; set; }

    public double RelativeX { get; set; }
    public double RelativeY { get; set; }
    public string? BlockId { get; set; }
    public int? SelectionStart { get; set; }
    public int? SelectionEnd { get; set; }

    /// <summary>
    /// Mã phòng học tùy chọn để áp dụng Audience Cursor Suppression khi Spotlight Mode đang bật.
    /// </summary>
    public string? RoomCode { get; set; }
}

/// <summary>
/// Thông tin con trỏ kèm danh tính người dùng phát tán tới các client khác trong tài liệu.
/// </summary>
public class UserCursorDto
{
    public string ConnectionId { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string ArticleId { get; set; } = string.Empty;
    public double X { get; set; }
    public double Y { get; set; }
    public double BlockPercent { get; set; }
    public string? NodeId { get; set; }
    public double RelativeX { get; set; }
    public double RelativeY { get; set; }
    public string? BlockId { get; set; }
    public int? SelectionStart { get; set; }
    public int? SelectionEnd { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Tin nhắn nổi ngữ cảnh gắn theo khối nội dung trên tài liệu cộng tác (TTL mặc định 8s trên DOM).
/// </summary>
public class FloatingMessageDto
{
    public Guid MessageId { get; set; } = Guid.NewGuid();

    [Required]
    public string ArticleId { get; set; } = string.Empty;

    public string UserId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;

    [Required]
    [StringLength(500, MinimumLength = 1)]
    public string Content { get; set; } = string.Empty;

    public string? AnchorBlockId { get; set; }
    public double OffsetY { get; set; }
    public int TtlSeconds { get; set; } = 8;
    public DateTime SentAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Trạng thái đồng bộ slide/phân đoạn bài giảng trong ClassroomHub.
/// </summary>
public class SlideStateDto
{
    [Required]
    public string RoomCode { get; set; } = string.Empty;

    public Guid? ArticleId { get; set; }
    public int SlideIndex { get; set; }
    public string? SectionAnchor { get; set; }
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Sự kiện giơ tay phát biểu trong phòng học trực tuyến.
/// </summary>
public class HandRaiseNotificationDto
{
    public string RoomCode { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public DateTime RaisedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Thông tin thành viên đang hiện diện trong một phòng học ClassroomHub.
/// </summary>
public class ClassroomParticipantDto
{
    public string ConnectionId { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string RoomCode { get; set; } = string.Empty;
    public bool CanInteract { get; set; }
    public DateTime? PermissionExpiresAtUtc { get; set; }
    public DateTime JoinedAtUtc { get; set; }
    public DateTime LastHeartbeatUtc { get; set; }
}

/// <summary>
/// Trạng thái chế độ lớp học (Spotlight Mode) đồng bộ vị trí khối kiến thức cho cả lớp (Phase 17A).
/// </summary>
public class SpotlightStateDto
{
    public string RoomCode { get; set; } = string.Empty;
    public bool IsSpotlightActive { get; set; }
    public string? ActiveBlockId { get; set; }
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Sự kiện cấp hoặc thu hồi quyền tương tác tạm thời (60s) cho học viên trong ClassroomHub (Phase 17A).
/// </summary>
public class InteractivePermissionDto
{
    public string RoomCode { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public bool CanInteract { get; set; }
    public int DurationSeconds { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
}

/// <summary>
/// Sự kiện học viên gửi yêu cầu xin duyệt vào phòng học.
/// </summary>
public class JoinRequestReceivedDto
{
    public string RoomCode { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Sự kiện chủ phòng duyệt hoặc từ chối yêu cầu vào phòng học.
/// </summary>
public class JoinApprovalUpdatedDto
{
    public string RoomCode { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public bool Approved { get; set; }
    public string DecidedBy { get; set; } = string.Empty;
    public DateTime DecidedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Sự kiện danh sách bài viết của phòng học vừa được cập nhật.
/// </summary>
public class PlaylistUpdatedDto
{
    public string RoomCode { get; set; } = string.Empty;
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Sự kiện chủ phòng chuyển bài viết đang trình chiếu để cả lớp đồng bộ tức thì.
/// </summary>
public class ActiveArticleChangedDto
{
    public string RoomCode { get; set; } = string.Empty;
    public string ArticleId { get; set; } = string.Empty;
    public string ArticleTitle { get; set; } = string.Empty;
    public string ArticleSlug { get; set; } = string.Empty;
    public string UpdatedBy { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
