using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Domain.Interfaces;

/// <summary>
/// Repository chuyên biệt cho thực thể Phiên Lớp Học (ClassroomSession) và người tham gia (SessionParticipant).
/// </summary>
public interface IClassroomSessionRepository : IRepository<ClassroomSession>
{
    Task<IReadOnlyList<ClassroomSession>> GetSessionsAsync(
        bool activeOnly = false,
        CancellationToken cancellationToken = default);

    Task<ClassroomSession?> GetByRoomCodeAsync(
        string roomCode,
        bool asNoTracking = true,
        CancellationToken cancellationToken = default);

    Task<bool> RoomCodeExistsAsync(
        string roomCode,
        Guid? excludeId = null,
        CancellationToken cancellationToken = default);

    Task<SessionParticipant?> GetParticipantAsync(
        Guid sessionId,
        Guid userId,
        CancellationToken cancellationToken = default);

    Task AddParticipantAsync(
        SessionParticipant participant,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<SessionParticipant>> GetParticipantsBySessionIdAsync(
        Guid sessionId,
        CancellationToken cancellationToken = default);
}
