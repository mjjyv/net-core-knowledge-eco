using Ecosystem.Domain.Common;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Domain.Entities;

/// <summary>
/// Thành viên tham gia phiên lớp học trực tuyến và trạng thái cấp quyền tương tác tạm thời (Phase 16).
/// </summary>
public class SessionParticipant : BaseEntity
{
    public Guid SessionId { get; set; }
    public ClassroomSession Session { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public UserRole Role { get; set; } = UserRole.Audience;
    public ParticipantAdmissionStatus AdmissionStatus { get; set; } = ParticipantAdmissionStatus.Approved;
    public bool CanInteract { get; set; } = false;
    public DateTime? PermissionExpiresAtUtc { get; set; }
    public DateTime JoinedAtUtc { get; set; } = DateTime.UtcNow;
}
