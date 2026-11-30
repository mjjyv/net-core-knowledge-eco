using Ecosystem.Application.DTOs;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Application.Interfaces;

/// <summary>
/// Dịch vụ quản trị phiên lớp học trực tuyến và trạng thái thành viên trong CSDL (Phase 16).
/// </summary>
public interface IClassroomSessionService
{
    Task<IReadOnlyList<ClassroomSessionResponseDto>> GetSessionsAsync(
        bool activeOnly = false,
        CancellationToken cancellationToken = default);

    Task<ClassroomSessionDetailResponseDto?> GetByRoomCodeAsync(
        string roomCode,
        CancellationToken cancellationToken = default);

    Task<ClassroomSessionDetailResponseDto?> GetByRoomCodeAsync(
        string roomCode,
        Guid? requesterUserId,
        bool isAdmin,
        CancellationToken cancellationToken = default);

    Task<ClassroomSessionDetailResponseDto> CreateAsync(
        Guid hostUserId,
        ClassroomSessionCreateDto dto,
        CancellationToken cancellationToken = default);

    Task<ClassroomSessionDetailResponseDto?> UpdateSpotlightAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        SpotlightUpdateDto dto,
        CancellationToken cancellationToken = default);

    Task<ClassroomSessionDetailResponseDto?> EndSessionAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        CancellationToken cancellationToken = default);

    Task<SessionParticipantResponseDto?> JoinSessionAsync(
        string roomCode,
        Guid userId,
        UserRole role,
        CancellationToken cancellationToken = default);

    Task<SessionParticipantResponseDto?> JoinSessionAsync(
        string roomCode,
        Guid userId,
        UserRole role,
        string? passcode,
        CancellationToken cancellationToken = default);

    Task<SessionParticipantResponseDto?> SetParticipantInteractionAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        GrantInteractionDto dto,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Tự động đóng các phòng học đã hết thời hạn (ExpiresAtUtc) hoặc không còn người học trong thời gian quy định.
    /// </summary>
    Task<int> CloseExpiredOrIdleSessionsAsync(CancellationToken cancellationToken = default);
}
