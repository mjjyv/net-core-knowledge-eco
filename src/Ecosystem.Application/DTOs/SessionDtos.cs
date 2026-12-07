using System.ComponentModel.DataAnnotations;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Application.DTOs;

/// <summary>
/// DTO tạo mới phiên lớp học trực tuyến (Phase 16).
/// </summary>
public class ClassroomSessionCreateDto
{
    public Guid? ArticleId { get; set; }

    /// <summary>
    /// URL hoặc slug bài viết gắn kèm (ví dụ: https://.../articles/slug hoặc /articles/slug).
    /// </summary>
    [StringLength(500, ErrorMessage = "URL bài viết không được vượt quá 500 ký tự.")]
    public string? ArticleUrl { get; set; }

    /// <summary>
    /// Danh sách nhiều ID bài viết được chọn sẵn cho buổi học để chuyển bài nhanh.
    /// </summary>
    public List<Guid>? ArticleIds { get; set; }

    /// <summary>
    /// Danh sách nhiều URL hoặc slug bài viết gắn kèm khi tạo phòng học.
    /// </summary>
    public List<string>? ArticleUrls { get; set; }

    [StringLength(50, MinimumLength = 3, ErrorMessage = "Mã phòng học phải từ 3 đến 50 ký tự.")]
    public string? RoomCode { get; set; }

    /// <summary>
    /// Trường tương thích cũ (đã thay bằng cơ chế chủ phòng xác nhận vào phòng).
    /// </summary>
    [StringLength(50, ErrorMessage = "Mật khẩu phòng không được vượt quá 50 ký tự.")]
    public string? RoomPasscode { get; set; }

    [Required(ErrorMessage = "Tiêu đề phiên lớp học là bắt buộc.")]
    [StringLength(200, MinimumLength = 3, ErrorMessage = "Tiêu đề phiên lớp học phải từ 3 đến 200 ký tự.")]
    public string Title { get; set; } = string.Empty;

    /// <summary>
    /// Thời lượng tối đa của phòng học tính theo phút (15 - 480 phút, mặc định 60 phút).
    /// </summary>
    [Range(15, 480, ErrorMessage = "Thời lượng phòng học phải từ 15 đến 480 phút.")]
    public int DurationMinutes { get; set; } = 60;

    public bool StartImmediately { get; set; } = true;
}

/// <summary>
/// DTO tham gia phòng học (kèm mật khẩu nếu phòng có đặt mật khẩu).
/// </summary>
public class JoinClassroomRequestDto
{
    [StringLength(50)]
    public string? Passcode { get; set; }
}

/// <summary>
/// DTO cập nhật trạng thái Spotlight Mode và khối bài giảng đang trình chiếu (Phase 16).
/// </summary>
public class SpotlightUpdateDto
{
    public bool IsSpotlightActive { get; set; }

    [StringLength(100, ErrorMessage = "ActiveBlockId không được vượt quá 100 ký tự.")]
    public string? ActiveBlockId { get; set; }
}

/// <summary>
/// DTO cấp/thu hồi quyền tương tác tạm thời cho học viên trong phiên học (Phase 16).
/// </summary>
public class GrantInteractionDto
{
    [Required]
    public Guid UserId { get; set; }

    public bool CanInteract { get; set; } = true;

    [Range(5, 600, ErrorMessage = "Thời gian cấp quyền tương tác phải từ 5 đến 600 giây.")]
    public int DurationSeconds { get; set; } = 60;
}

/// <summary>
/// DTO chủ phòng duyệt hoặc từ chối yêu cầu vào phòng học của thành viên.
/// </summary>
public class RespondAdmissionDto
{
    [Required]
    public Guid UserId { get; set; }

    public bool Approve { get; set; } = true;
}

/// <summary>
/// DTO thêm một bài viết mới vào danh sách học của phòng đang mở (qua ID hoặc URL/slug).
/// </summary>
public class AddClassroomArticleDto
{
    public Guid? ArticleId { get; set; }

    [StringLength(500, ErrorMessage = "URL bài viết không được vượt quá 500 ký tự.")]
    public string? ArticleUrl { get; set; }

    /// <summary>
    /// Nếu true (và người gọi là chủ phòng/Admin), tự động chuyển bài viết vừa thêm làm bài đang trình chiếu.
    /// </summary>
    public bool MakeActive { get; set; } = false;
}

/// <summary>
/// DTO chuyển bài viết đang trình chiếu trong phòng học.
/// </summary>
public class SetActiveClassroomArticleDto
{
    [Required]
    public Guid ArticleId { get; set; }
}

/// <summary>
/// Tóm tắt một bài viết trong danh sách bài giảng của phòng học.
/// </summary>
public class ClassroomArticleItemDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public int ReadingTimeMinutes { get; set; }
}

/// <summary>
/// Thông tin thành viên tham gia một phiên lớp học trong CSDL.
/// </summary>
public class SessionParticipantResponseDto
{
    public Guid UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public string RoleName => Role.ToString();
    public ParticipantAdmissionStatus AdmissionStatus { get; set; } = ParticipantAdmissionStatus.Approved;
    public string AdmissionStatusName => AdmissionStatus.ToString();
    public bool CanInteract { get; set; }
    public DateTime? PermissionExpiresAtUtc { get; set; }
    public DateTime JoinedAtUtc { get; set; }
}

/// <summary>
/// DTO tóm tắt phiên lớp học.
/// </summary>
public class ClassroomSessionResponseDto
{
    public Guid Id { get; set; }
    public Guid HostId { get; set; }
    public string HostName { get; set; } = string.Empty;
    public Guid? ArticleId { get; set; }
    public int ArticleCount { get; set; }
    public string RoomCode { get; set; } = string.Empty;
    public bool HasPassword { get; set; }
    public bool RequiresHostApproval { get; set; } = true;
    public string? RoomPasscode { get; set; }
    public string Title { get; set; } = string.Empty;
    public SessionStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public bool IsSpotlightActive { get; set; }
    public string? ActiveBlockId { get; set; }
    public int DurationMinutes { get; set; } = 60;
    public DateTime? StartedAt { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
    public DateTime? EndedAt { get; set; }
    public int ParticipantCount { get; set; }
    public int PendingParticipantCount { get; set; }
    public int ActiveParticipantCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>
/// DTO chi tiết phiên lớp học kèm danh sách thành viên tham gia và danh sách bài viết của lớp.
/// </summary>
public class ClassroomSessionDetailResponseDto : ClassroomSessionResponseDto
{
    public List<SessionParticipantResponseDto> Participants { get; set; } = new();
    public List<ClassroomArticleItemDto> Articles { get; set; } = new();
}
