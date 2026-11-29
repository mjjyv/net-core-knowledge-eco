using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.WebAPI.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace Ecosystem.WebAPI.Services;

/// <summary>
/// BackgroundService thực thi Eviction Policy (30 giây) cho kết nối rớt mạng và tự động thu hồi
/// quyền tương tác tạm thời (60 giây) của học viên khi hết hạn trong ClassroomHub (Phase 14 &amp; Phase 17A).
/// </summary>
public class ClassroomHeartbeatMonitorService : BackgroundService
{
    private static readonly TimeSpan CheckInterval = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan ConnectionTimeout = TimeSpan.FromSeconds(30);

    private readonly IClassroomPresenceTracker _presenceTracker;
    private readonly IHubContext<ClassroomHub> _hubContext;
    private readonly ILogger<ClassroomHeartbeatMonitorService> _logger;

    public ClassroomHeartbeatMonitorService(
        IClassroomPresenceTracker presenceTracker,
        IHubContext<ClassroomHub> hubContext,
        ILogger<ClassroomHeartbeatMonitorService> logger)
    {
        _presenceTracker = presenceTracker;
        _hubContext = hubContext;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(CheckInterval);

        while (!stoppingToken.IsCancellationRequested && await timer.WaitForNextTickAsync(stoppingToken))
        {
            var evictedList = _presenceTracker.EvictStaleConnections(ConnectionTimeout);
            foreach (var participant in evictedList)
            {
                _logger.LogInformation(
                    "Evicted stale classroom connection {ConnectionId} ({Username}) from room {RoomCode} after 30s timeout.",
                    participant.ConnectionId,
                    participant.Username,
                    participant.RoomCode);

                var groupName = ClassroomHub.GetRoomGroup(participant.RoomCode);
                await _hubContext.Groups.RemoveFromGroupAsync(participant.ConnectionId, groupName, stoppingToken);
                await _hubContext.Clients.Group(groupName).SendAsync("ParticipantEvicted", participant, stoppingToken);
            }

            var revokedList = _presenceTracker.RevokeExpiredInteractionPermissions();
            foreach (var participant in revokedList)
            {
                _logger.LogInformation(
                    "Revoked expired interactive permission for {Username} ({UserId}) in room {RoomCode}.",
                    participant.Username,
                    participant.UserId,
                    participant.RoomCode);

                var groupName = ClassroomHub.GetRoomGroup(participant.RoomCode);
                var notification = new InteractivePermissionDto
                {
                    RoomCode = participant.RoomCode,
                    UserId = participant.UserId,
                    Username = participant.Username,
                    CanInteract = false,
                    DurationSeconds = 0,
                    ExpiresAtUtc = null
                };
                await _hubContext.Clients.Group(groupName)
                    .SendAsync("InteractivePermissionUpdated", notification, stoppingToken);
            }
        }
    }
}
