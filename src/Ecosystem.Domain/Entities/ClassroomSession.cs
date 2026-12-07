using Ecosystem.Domain.Common;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Domain.Entities;

/// <summary>
/// Phiên lớp học / cộng tác trực tuyến thời gian thực.
/// </summary>
public class ClassroomSession : BaseEntity, IAggregateRoot
{
    public Guid HostId { get; set; }
    public User Host { get; set; } = null!;

    public Guid? ArticleId { get; set; }
    public Article? Article { get; set; }

    /// <summary>
    /// Danh sách JSON các ArticleId được gắn sẵn / thêm trực tiếp vào phòng học để chuyển bài nhanh.
    /// </summary>
    public string ArticleIdsJson { get; set; } = "[]";

    public string RoomCode { get; set; } = string.Empty;
    public string? RoomPasscode { get; set; }
    public string Title { get; set; } = string.Empty;
    public SessionStatus Status { get; set; } = SessionStatus.Scheduled;
    public bool IsSpotlightActive { get; set; } = false;
    public string? ActiveBlockId { get; set; }
    public int DurationMinutes { get; set; } = 60;
    public DateTime? StartedAt { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
    public DateTime LastActivityAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? EndedAt { get; set; }

    public ICollection<SessionParticipant> Participants { get; set; } = new List<SessionParticipant>();
}
