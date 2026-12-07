using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Ecosystem.WebAPI.Hubs;

/// <summary>
/// SignalR Hub điều phối phiên lớp học trực tuyến theo thời gian thực (/hubs/classroom - Phase 14 &amp; Phase 17A).
/// Hỗ trợ Spotlight Mode, cấp/thu hồi quyền tương tác 60s, chuyển slide, giơ tay và Heartbeat Eviction 30s.
/// </summary>
[Authorize]
public class ClassroomHub : Hub
{
    private readonly IClassroomPresenceTracker _presenceTracker;
    private readonly IRealtimePresenceCache? _presenceCache;
    private readonly IClassroomSessionService? _sessionService;

    public ClassroomHub(IClassroomPresenceTracker presenceTracker)
        : this(presenceTracker, null, null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public ClassroomHub(
        IClassroomPresenceTracker presenceTracker,
        IRealtimePresenceCache? presenceCache = null,
        IClassroomSessionService? sessionService = null)
    {
        _presenceTracker = presenceTracker;
        _presenceCache = presenceCache;
        _sessionService = sessionService;
    }

    public async Task<IReadOnlyList<ClassroomParticipantDto>> JoinClassroom(string roomCode)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            throw new HubException("Mã phòng học (roomCode) không được để trống.");
        }

        var normalizedRoom = roomCode.Trim();
        var (userId, username, role) = HubIdentityHelper.ExtractIdentity(Context);

        var participant = _presenceTracker.JoinRoom(Context.ConnectionId, normalizedRoom, userId, username, role);
        await Groups.AddToGroupAsync(Context.ConnectionId, GetRoomGroup(normalizedRoom));

        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("ParticipantJoined", participant);

        // Đồng bộ lại trạng thái Spotlight hiện hành cho người mới tham gia (nếu có)
        var currentSpotlight = _presenceCache?.GetSpotlightState(normalizedRoom);
        if (currentSpotlight != null)
        {
            await Clients.Caller.SendAsync("SpotlightModeChanged", currentSpotlight);
        }

        return _presenceTracker.GetRoomParticipants(normalizedRoom);
    }

    public async Task LeaveClassroom(string roomCode)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            return;
        }

        var normalizedRoom = roomCode.Trim();
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetRoomGroup(normalizedRoom));

        var left = _presenceTracker.LeaveByConnection(Context.ConnectionId);
        if (left != null)
        {
            await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("ParticipantLeft", left);
        }
    }

    public Task Heartbeat(string roomCode)
    {
        _presenceTracker.UpdateHeartbeat(Context.ConnectionId);
        return Task.CompletedTask;
    }

    public async Task BroadcastSlideChange(SlideStateDto state)
    {
        if (state == null || string.IsNullOrWhiteSpace(state.RoomCode))
        {
            throw new HubException("Thiếu mã phòng học (RoomCode) khi đồng bộ slide.");
        }

        EnsureHostOrPresenter("chuyển slide");

        var (_, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        var normalizedRoom = state.RoomCode.Trim();

        var broadcastState = new SlideStateDto
        {
            RoomCode = normalizedRoom,
            ArticleId = state.ArticleId,
            SlideIndex = state.SlideIndex,
            SectionAnchor = state.SectionAnchor,
            UpdatedBy = username,
            UpdatedAtUtc = DateTime.UtcNow
        };

        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("ReceiveSlideChange", broadcastState);
    }

    /// <summary>
    /// Bật/tắt Chế độ Lớp học (Spotlight Mode) — khóa cuộn theo Host và bật Audience Cursor Suppression.
    /// </summary>
    public async Task SetSpotlightMode(string roomCode, bool isActive, string? activeBlockId = null)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            throw new HubException("Mã phòng học (roomCode) không được để trống.");
        }

        EnsureHostOrPresenter("bật/tắt chế độ Spotlight");

        var (_, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        var normalizedRoom = roomCode.Trim();
        var state = new SpotlightStateDto
        {
            RoomCode = normalizedRoom,
            IsSpotlightActive = isActive,
            ActiveBlockId = string.IsNullOrWhiteSpace(activeBlockId) ? null : activeBlockId.Trim(),
            UpdatedBy = username,
            UpdatedAtUtc = DateTime.UtcNow
        };

        _presenceCache?.SetSpotlightState(normalizedRoom, state);
        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("SpotlightModeChanged", state);
    }

    /// <summary>
    /// Phát sóng vị trí khối DOM hiện tại của giảng viên để màn hình học viên cuộn mượt theo.
    /// </summary>
    public async Task BroadcastSpotlightLocation(string roomCode, string blockId)
    {
        if (string.IsNullOrWhiteSpace(roomCode) || string.IsNullOrWhiteSpace(blockId))
        {
            throw new HubException("RoomCode và BlockId không được để trống khi điều hướng Spotlight.");
        }

        EnsureHostOrPresenter("điều hướng vị trí Spotlight");

        var (_, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        var normalizedRoom = roomCode.Trim();
        var existing = _presenceCache?.GetSpotlightState(normalizedRoom);
        var state = new SpotlightStateDto
        {
            RoomCode = normalizedRoom,
            IsSpotlightActive = existing?.IsSpotlightActive ?? true,
            ActiveBlockId = blockId.Trim(),
            UpdatedBy = username,
            UpdatedAtUtc = DateTime.UtcNow
        };

        _presenceCache?.SetSpotlightState(normalizedRoom, state);
        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("SpotlightLocationMoved", state);
    }

    /// <summary>
    /// Cấp hoặc thu hồi quyền tương tác tạm thời (mặc định 60 giây) cho học viên đang giơ tay phát biểu.
    /// </summary>
    public async Task GrantInteractivePermission(string roomCode, string targetUserId, int durationSeconds = 60)
    {
        if (string.IsNullOrWhiteSpace(roomCode) || string.IsNullOrWhiteSpace(targetUserId))
        {
            throw new HubException("RoomCode và targetUserId không được để trống.");
        }

        EnsureHostOrPresenter("cấp quyền tương tác học viên");

        var normalizedRoom = roomCode.Trim();
        var grant = durationSeconds > 0;
        var clampedDuration = grant ? Math.Clamp(durationSeconds, 5, 600) : 0;
        var updatedList = _presenceTracker.SetUserInteractionPermission(
            normalizedRoom,
            targetUserId.Trim(),
            grant,
            grant ? TimeSpan.FromSeconds(clampedDuration) : null);

        var first = updatedList.FirstOrDefault();
        var payload = new InteractivePermissionDto
        {
            RoomCode = normalizedRoom,
            UserId = targetUserId.Trim(),
            Username = first?.Username ?? string.Empty,
            CanInteract = first?.CanInteract ?? grant,
            DurationSeconds = clampedDuration,
            ExpiresAtUtc = first?.PermissionExpiresAtUtc
        };

        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("InteractivePermissionUpdated", payload);
    }

    public async Task HandRaise(string userId)
    {
        var participant = _presenceTracker.GetParticipant(Context.ConnectionId);
        if (participant == null)
        {
            throw new HubException("Bạn cần tham gia phòng học (JoinClassroom) trước khi giơ tay phát biểu.");
        }

        var (verifiedUserId, username, role) = HubIdentityHelper.ExtractIdentity(Context);
        var effectiveUserId = string.IsNullOrWhiteSpace(verifiedUserId) ? userId : verifiedUserId;

        var notification = new HandRaiseNotificationDto
        {
            RoomCode = participant.RoomCode,
            UserId = effectiveUserId,
            Username = username,
            Role = role,
            RaisedAtUtc = DateTime.UtcNow
        };

        await Clients.Group(GetRoomGroup(participant.RoomCode)).SendAsync("ReceiveHandRaise", notification);
    }

    /// <summary>
    /// Học viên hoàn tác / hạ tay yêu cầu phát biểu hiện tại trong phòng học.
    /// </summary>
    public async Task CancelHandRaise(string? roomCode = null)
    {
        var participant = _presenceTracker.GetParticipant(Context.ConnectionId);
        var effectiveRoom = string.IsNullOrWhiteSpace(roomCode)
            ? participant?.RoomCode
            : roomCode.Trim();

        if (string.IsNullOrWhiteSpace(effectiveRoom))
        {
            return;
        }

        var (verifiedUserId, username, role) = HubIdentityHelper.ExtractIdentity(Context);
        var notification = new HandRaiseNotificationDto
        {
            RoomCode = effectiveRoom,
            UserId = verifiedUserId,
            Username = username,
            Role = role,
            RaisedAtUtc = DateTime.UtcNow
        };

        await Clients.Group(GetRoomGroup(effectiveRoom)).SendAsync("HandRaiseCancelled", notification);
    }

    /// <summary>
    /// Học viên chờ duyệt tham gia phòng chờ (waiting group) và thông báo tức thời cho chủ phòng.
    /// </summary>
    public async Task RequestJoinApproval(string roomCode)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            throw new HubException("Mã phòng học (roomCode) không được để trống.");
        }

        var normalizedRoom = roomCode.Trim().ToUpperInvariant();
        var (userId, username, role) = HubIdentityHelper.ExtractIdentity(Context);
        await Groups.AddToGroupAsync(Context.ConnectionId, GetWaitingGroup(normalizedRoom));

        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("JoinRequestReceived", new JoinRequestReceivedDto
        {
            RoomCode = normalizedRoom,
            UserId = userId,
            Username = username,
            Role = role,
            RequestedAtUtc = DateTime.UtcNow
        });
    }

    /// <summary>
    /// Chủ phòng phát sóng kết quả duyệt / từ chối tới phòng chờ và các thành viên trong phòng.
    /// </summary>
    public async Task RespondJoinApproval(string roomCode, string targetUserId, bool approved)
    {
        if (string.IsNullOrWhiteSpace(roomCode) || string.IsNullOrWhiteSpace(targetUserId))
        {
            throw new HubException("RoomCode và targetUserId không được để trống.");
        }

        var normalizedRoom = roomCode.Trim().ToUpperInvariant();
        await EnsureSessionModeratorAsync(normalizedRoom, "duyệt thành viên vào phòng");

        var (_, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        var payload = new JoinApprovalUpdatedDto
        {
            RoomCode = normalizedRoom,
            UserId = targetUserId.Trim(),
            Approved = approved,
            DecidedBy = username,
            DecidedAtUtc = DateTime.UtcNow
        };

        await Clients.Group(GetWaitingGroup(normalizedRoom)).SendAsync("JoinApprovalUpdated", payload);
        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("JoinApprovalUpdated", payload);
    }

    /// <summary>
    /// Phát sóng sự kiện danh sách bài viết của lớp vừa được thêm bài mới để tất cả học viên đồng bộ ngay.
    /// </summary>
    public async Task BroadcastPlaylistUpdated(string roomCode)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            return;
        }

        var normalizedRoom = roomCode.Trim().ToUpperInvariant();
        var (_, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("PlaylistUpdated", new PlaylistUpdatedDto
        {
            RoomCode = normalizedRoom,
            UpdatedBy = username,
            UpdatedAtUtc = DateTime.UtcNow
        });
    }

    /// <summary>
    /// Chủ phòng phát sóng sự kiện đổi bài viết đang giảng để màn hình lớp học chuyển đồng bộ.
    /// </summary>
    public async Task BroadcastActiveArticleChanged(string roomCode, string articleId, string? articleTitle = null, string? articleSlug = null)
    {
        if (string.IsNullOrWhiteSpace(roomCode) || string.IsNullOrWhiteSpace(articleId))
        {
            throw new HubException("RoomCode và articleId không được để trống.");
        }

        var normalizedRoom = roomCode.Trim().ToUpperInvariant();
        await EnsureSessionModeratorAsync(normalizedRoom, "chuyển bài giảng cho cả lớp");

        var (_, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        await Clients.Group(GetRoomGroup(normalizedRoom)).SendAsync("ActiveArticleChanged", new ActiveArticleChangedDto
        {
            RoomCode = normalizedRoom,
            ArticleId = articleId.Trim(),
            ArticleTitle = articleTitle ?? string.Empty,
            ArticleSlug = articleSlug ?? string.Empty,
            UpdatedBy = username,
            UpdatedAtUtc = DateTime.UtcNow
        });
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var left = _presenceTracker.LeaveByConnection(Context.ConnectionId);
        if (left != null)
        {
            await Clients.Group(GetRoomGroup(left.RoomCode)).SendAsync("ParticipantLeft", left);
        }

        await base.OnDisconnectedAsync(exception);
    }

    private void EnsureHostOrPresenter(string actionDescription)
    {
        var isAllowed = Context.User?.IsInRole(AuthConstants.Roles.Host) == true
                        || Context.User?.IsInRole(AuthConstants.Roles.Presenter) == true;
        if (!isAllowed)
        {
            throw new HubException($"Chỉ Host hoặc Presenter mới được phép {actionDescription}.");
        }
    }

    private async Task EnsureSessionModeratorAsync(string roomCode, string actionDescription)
    {
        if (Context.User?.IsInRole(AuthConstants.Roles.Host) == true ||
            Context.User?.IsInRole(AuthConstants.Roles.Presenter) == true)
        {
            return;
        }

        if (_sessionService != null)
        {
            var (userIdStr, _, _) = HubIdentityHelper.ExtractIdentity(Context);
            if (Guid.TryParse(userIdStr, out var userId))
            {
                var session = await _sessionService.GetByRoomCodeAsync(roomCode, userId, isAdmin: false);
                if (session != null && session.HostId == userId)
                {
                    return;
                }
            }
        }

        throw new HubException($"Chỉ chủ phòng (Host) hoặc Presenter mới được phép {actionDescription}.");
    }

    public static string GetRoomGroup(string roomCode) => $"room:{roomCode.Trim().ToUpperInvariant()}";
    public static string GetWaitingGroup(string roomCode) => $"waiting:{roomCode.Trim().ToUpperInvariant()}";
}
