using Ecosystem.Application.DTOs;

namespace Ecosystem.Application.Interfaces;

/// <summary>
/// Hợp đồng quản lý trạng thái hiện diện, Heartbeat (Eviction 30s) và phân quyền tương tác 60s
/// của các kết nối trong ClassroomHub.
/// </summary>
public interface IClassroomPresenceTracker
{
    ClassroomParticipantDto JoinRoom(string connectionId, string roomCode, string userId, string username, string role);
    ClassroomParticipantDto? LeaveByConnection(string connectionId);
    bool UpdateHeartbeat(string connectionId);
    ClassroomParticipantDto? GetParticipant(string connectionId);
    IReadOnlyList<ClassroomParticipantDto> GetRoomParticipants(string roomCode);
    IReadOnlyList<ClassroomParticipantDto> EvictStaleConnections(TimeSpan timeout);

    IReadOnlyList<ClassroomParticipantDto> SetUserInteractionPermission(
        string roomCode,
        string userId,
        bool canInteract,
        TimeSpan? duration = null);

    bool CanUserInteract(string roomCode, string userId);

    IReadOnlyList<ClassroomParticipantDto> RevokeExpiredInteractionPermissions();
}
