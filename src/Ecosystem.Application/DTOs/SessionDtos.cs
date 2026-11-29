using System.ComponentModel.DataAnnotations;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Application.DTOs;

/// <summary>
/// DTO tạo mới phiên lớp học trực tuyến (Phase 16).
/// </summary>
public class ClassroomSessionCreateDto
{
    public Guid? ArticleId { get; set; }

    [StringLength(50, MinimumLength = 3, ErrorMessage = "Mã phòng học phải từ 3 đến 50 ký tự.")]
    public string? RoomCode { get; set; }

    [Required(ErrorMessage = "Tiêu đề phiên lớp học là bắt buộc.")]
    [StringLength(200, MinimumLength = 3, ErrorMessage = "Tiêu đề phiên lớp học phải từ 3 đến 200 ký tự.")]
    public string Title { get; set; } = string.Empty;

    public bool StartImmediately { get; set; } = true;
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
/// Thông tin thành viên tham gia một phiên lớp học trong CSDL.
/// </summary>
public class SessionParticipantResponseDto
{
    public Guid UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public string RoleName => Role.ToString();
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
    public string RoomCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public SessionStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public bool IsSpotlightActive { get; set; }
    public string? ActiveBlockId { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public int ParticipantCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>
/// DTO chi tiết phiên lớp học kèm danh sách thành viên tham gia.
/// </summary>
public class ClassroomSessionDetailResponseDto : ClassroomSessionResponseDto
{
    public List<SessionParticipantResponseDto> Participants { get; set; } = new();
}
