using System.Collections.Concurrent;
using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;

namespace Ecosystem.WebAPI.Hubs;

/// <summary>
/// Quản lý danh sách kết nối hiện diện trong ClassroomHub bằng ConcurrentDictionary an toàn đa luồng,
/// hỗ trợ Eviction Policy 30 giây và phân quyền tương tác 60 giây (Phase 14 &amp; Phase 17A).
/// </summary>
public class ClassroomPresenceTracker : IClassroomPresenceTracker
{
    private readonly ConcurrentDictionary<string, ClassroomParticipantDto> _connections = new();
    private readonly Func<DateTime> _utcNowProvider;

    public ClassroomPresenceTracker() : this(() => DateTime.UtcNow)
    {
    }

    public ClassroomPresenceTracker(Func<DateTime> utcNowProvider)
    {
        _utcNowProvider = utcNowProvider;
    }

    public ClassroomParticipantDto JoinRoom(
        string connectionId,
        string roomCode,
        string userId,
        string username,
        string role)
    {
        var now = _utcNowProvider();
        var isPrivileged = IsPrivilegedRole(role);
        var participant = new ClassroomParticipantDto
        {
            ConnectionId = connectionId,
            RoomCode = roomCode.Trim(),
            UserId = userId,
            Username = username,
            Role = role,
            CanInteract = isPrivileged,
            PermissionExpiresAtUtc = null,
            JoinedAtUtc = now,
            LastHeartbeatUtc = now
        };

        _connections[connectionId] = participant;
        return participant;
    }

    public ClassroomParticipantDto? LeaveByConnection(string connectionId)
    {
        return _connections.TryRemove(connectionId, out var removed) ? removed : null;
    }

    public bool UpdateHeartbeat(string connectionId)
    {
        if (!_connections.TryGetValue(connectionId, out var existing))
        {
            return false;
        }

        existing.LastHeartbeatUtc = _utcNowProvider();
        return true;
    }

    public ClassroomParticipantDto? GetParticipant(string connectionId)
    {
        return _connections.TryGetValue(connectionId, out var participant) ? participant : null;
    }

    public IReadOnlyList<ClassroomParticipantDto> GetRoomParticipants(string roomCode)
    {
        var normalized = roomCode.Trim();
        return _connections.Values
            .Where(p => p.RoomCode.Equals(normalized, StringComparison.OrdinalIgnoreCase))
            .OrderBy(p => p.JoinedAtUtc)
            .ToList();
    }

    public IReadOnlyList<ClassroomParticipantDto> EvictStaleConnections(TimeSpan timeout)
    {
        var cutoff = _utcNowProvider().Subtract(timeout);
        var evicted = new List<ClassroomParticipantDto>();

        foreach (var pair in _connections)
        {
            if (pair.Value.LastHeartbeatUtc < cutoff && _connections.TryRemove(pair.Key, out var removed))
            {
                evicted.Add(removed);
            }
        }

        return evicted;
    }

    public IReadOnlyList<ClassroomParticipantDto> SetUserInteractionPermission(
        string roomCode,
        string userId,
        bool canInteract,
        TimeSpan? duration = null)
    {
        if (string.IsNullOrWhiteSpace(roomCode) || string.IsNullOrWhiteSpace(userId))
        {
            return Array.Empty<ClassroomParticipantDto>();
        }

        var normalizedRoom = roomCode.Trim();
        var normalizedUser = userId.Trim();
        var expiresAt = canInteract && duration.HasValue && duration.Value > TimeSpan.Zero
            ? _utcNowProvider().Add(duration.Value)
            : (DateTime?)null;

        var updated = new List<ClassroomParticipantDto>();
        foreach (var participant in _connections.Values)
        {
            if (participant.RoomCode.Equals(normalizedRoom, StringComparison.OrdinalIgnoreCase)
                && participant.UserId.Equals(normalizedUser, StringComparison.OrdinalIgnoreCase))
            {
                if (IsPrivilegedRole(participant.Role))
                {
                    participant.CanInteract = true;
                    participant.PermissionExpiresAtUtc = null;
                }
                else
                {
                    participant.CanInteract = canInteract;
                    participant.PermissionExpiresAtUtc = expiresAt;
                }

                updated.Add(participant);
            }
        }

        return updated;
    }

    public bool CanUserInteract(string roomCode, string userId)
    {
        if (string.IsNullOrWhiteSpace(roomCode) || string.IsNullOrWhiteSpace(userId))
        {
            return false;
        }

        var now = _utcNowProvider();
        var normalizedRoom = roomCode.Trim();
        var normalizedUser = userId.Trim();

        return _connections.Values.Any(p =>
            p.RoomCode.Equals(normalizedRoom, StringComparison.OrdinalIgnoreCase)
            && p.UserId.Equals(normalizedUser, StringComparison.OrdinalIgnoreCase)
            && (IsPrivilegedRole(p.Role)
                || (p.CanInteract && (!p.PermissionExpiresAtUtc.HasValue || p.PermissionExpiresAtUtc.Value > now))));
    }

    public IReadOnlyList<ClassroomParticipantDto> RevokeExpiredInteractionPermissions()
    {
        var now = _utcNowProvider();
        var revoked = new List<ClassroomParticipantDto>();

        foreach (var participant in _connections.Values)
        {
            if (!IsPrivilegedRole(participant.Role)
                && participant.CanInteract
                && participant.PermissionExpiresAtUtc.HasValue
                && participant.PermissionExpiresAtUtc.Value <= now)
            {
                participant.CanInteract = false;
                participant.PermissionExpiresAtUtc = null;
                revoked.Add(participant);
            }
        }

        return revoked;
    }

    private static bool IsPrivilegedRole(string role) =>
        string.Equals(role, AuthConstants.Roles.Host, StringComparison.OrdinalIgnoreCase)
        || string.Equals(role, AuthConstants.Roles.Presenter, StringComparison.OrdinalIgnoreCase);
}
