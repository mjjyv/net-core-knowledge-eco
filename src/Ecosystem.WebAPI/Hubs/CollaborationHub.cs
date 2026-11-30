using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Ecosystem.WebAPI.Hubs;

/// <summary>
/// SignalR Hub phục vụ cộng tác đa người dùng trên tài liệu (/hubs/collaboration - Phase 14 &amp; Phase 17A).
/// Hỗ trợ MessagePack, IMemoryCache TTL 30s, tọa độ tương đối [0,1], chat nổi 8s và Yjs CRDT Binary Relay.
/// </summary>
[Authorize]
public class CollaborationHub : Hub
{
    private const int MaxCrdtFrameBytes = 1024 * 1024; // 1MB guard per binary frame
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, string> ConnectionRoomBindings = new();

    private readonly IRealtimePresenceCache? _presenceCache;
    private readonly IClassroomPresenceTracker? _classroomTracker;

    public CollaborationHub() : this(null, null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public CollaborationHub(
        IRealtimePresenceCache? presenceCache = null,
        IClassroomPresenceTracker? classroomTracker = null)
    {
        _presenceCache = presenceCache;
        _classroomTracker = classroomTracker;
    }

    public async Task JoinDocument(string articleId)
    {
        if (string.IsNullOrWhiteSpace(articleId))
        {
            throw new HubException("Mã tài liệu (articleId) không được để trống.");
        }

        var normalizedId = articleId.Trim();
        var groupName = GetDocumentGroup(normalizedId);
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);

        var (userId, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        await Clients.OthersInGroup(groupName).SendAsync("UserJoinedDocument", new
        {
            connectionId = Context.ConnectionId,
            userId,
            username,
            articleId = normalizedId,
            joinedAtUtc = DateTime.UtcNow
        });
    }

    /// <summary>
    /// Gắn ngữ cảnh mã phòng học để kiểm soát phân quyền đồng biên tập CRDT theo phiên Classroom.
    /// </summary>
    public Task BindClassroomRoom(string roomCode)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            ConnectionRoomBindings.TryRemove(Context.ConnectionId, out _);
            return Task.CompletedTask;
        }

        ConnectionRoomBindings[Context.ConnectionId] = roomCode.Trim();
        return Task.CompletedTask;
    }

    public async Task LeaveDocument(string articleId)
    {
        ConnectionRoomBindings.TryRemove(Context.ConnectionId, out _);
        if (string.IsNullOrWhiteSpace(articleId))
        {
            return;
        }

        var normalizedId = articleId.Trim();
        var groupName = GetDocumentGroup(normalizedId);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
        _presenceCache?.RemoveCursorPresence(normalizedId, Context.ConnectionId);

        var (userId, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        await Clients.OthersInGroup(groupName).SendAsync("UserLeftDocument", new
        {
            connectionId = Context.ConnectionId,
            userId,
            username,
            articleId = normalizedId,
            leftAtUtc = DateTime.UtcNow
        });
    }

    public Task<IReadOnlyList<UserCursorDto>> GetActiveCursors(string articleId)
    {
        if (string.IsNullOrWhiteSpace(articleId))
        {
            return Task.FromResult<IReadOnlyList<UserCursorDto>>(Array.Empty<UserCursorDto>());
        }

        var cursors = _presenceCache?.GetActiveCursors(articleId.Trim()) ?? Array.Empty<UserCursorDto>();
        return Task.FromResult(cursors);
    }

    public async Task SendCursorPosition(CursorPositionDto dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.ArticleId))
        {
            throw new HubException("Thiếu mã tài liệu (ArticleId) khi cập nhật vị trí con trỏ.");
        }

        var (userId, username, role) = HubIdentityHelper.ExtractIdentity(Context);

        // Chống bão gói tin ở Chế độ Lớp học (Audience Cursor Suppression)
        if (!string.IsNullOrWhiteSpace(dto.RoomCode) && _presenceCache != null)
        {
            var spotlight = _presenceCache.GetSpotlightState(dto.RoomCode);
            var isAudience = string.Equals(role, AuthConstants.Roles.Audience, StringComparison.OrdinalIgnoreCase);
            if (spotlight != null && spotlight.IsSpotlightActive && isAudience)
            {
                var allowed = _classroomTracker?.CanUserInteract(dto.RoomCode, userId) ?? false;
                if (!allowed)
                {
                    return;
                }
            }
        }

        var normalizedArticleId = dto.ArticleId.Trim();
        var payload = new UserCursorDto
        {
            ConnectionId = Context.ConnectionId,
            UserId = userId,
            Username = username,
            ArticleId = normalizedArticleId,
            X = dto.X,
            Y = dto.Y,
            BlockPercent = dto.BlockPercent,
            NodeId = dto.NodeId ?? dto.BlockId,
            RelativeX = Math.Clamp(dto.RelativeX, 0.0, 1.0),
            RelativeY = Math.Clamp(dto.RelativeY, 0.0, 1.0),
            BlockId = dto.BlockId ?? dto.NodeId,
            SelectionStart = dto.SelectionStart,
            SelectionEnd = dto.SelectionEnd,
            UpdatedAtUtc = DateTime.UtcNow
        };

        _presenceCache?.SetCursorPresence(normalizedArticleId, Context.ConnectionId, payload);

        await Clients.OthersInGroup(GetDocumentGroup(normalizedArticleId))
            .SendAsync("ReceiveCursorPosition", payload);
    }

    public async Task SendFloatingMessage(FloatingMessageDto dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.ArticleId) || string.IsNullOrWhiteSpace(dto.Content))
        {
            throw new HubException("ArticleId và nội dung tin nhắn nổi (Content) không được để trống.");
        }

        if (dto.Content.Length > 500)
        {
            throw new HubException("Nội dung tin nhắn nổi không được vượt quá 500 ký tự.");
        }

        var (userId, username, _) = HubIdentityHelper.ExtractIdentity(Context);
        var message = new FloatingMessageDto
        {
            MessageId = dto.MessageId == Guid.Empty ? Guid.NewGuid() : dto.MessageId,
            ArticleId = dto.ArticleId.Trim(),
            UserId = userId,
            Username = username,
            Content = dto.Content.Trim(),
            AnchorBlockId = dto.AnchorBlockId,
            OffsetY = dto.OffsetY,
            TtlSeconds = 8,
            SentAtUtc = DateTime.UtcNow
        };

        await Clients.Group(GetDocumentGroup(dto.ArticleId))
            .SendAsync("ReceiveFloatingMessage", message);
    }

    /// <summary>
    /// Yjs CRDT Bước 1: Phát sóng State Vector nhị phân lib0 tới các peer khác để xin cập nhật còn thiếu.
    /// </summary>
    public async Task SendCrdtSyncStep1(string articleId, byte[] stateVector)
    {
        ValidateCrdtPayload(articleId, stateVector);
        await Clients.OthersInGroup(GetDocumentGroup(articleId))
            .SendAsync("ReceiveCrdtSyncStep1", Context.ConnectionId, articleId.Trim(), stateVector);
    }

    /// <summary>
    /// Yjs CRDT Bước 2: Trả trực tiếp bản vá nhị phân còn thiếu cho một kết nối peer cụ thể.
    /// </summary>
    public async Task SendCrdtSyncStep2(string targetConnectionId, string articleId, byte[] update)
    {
        if (string.IsNullOrWhiteSpace(targetConnectionId))
        {
            throw new HubException("Thiếu targetConnectionId khi gửi SyncStep2.");
        }

        ValidateCrdtPayload(articleId, update);
        await Clients.Client(targetConnectionId.Trim())
            .SendAsync("ReceiveCrdtSyncStep2", Context.ConnectionId, articleId.Trim(), update);
    }

    /// <summary>
    /// Yjs CRDT Cập nhật gia tăng: Kiểm tra quyền đồng biên tập trong phòng học, lưu đệm RAM và phát sóng.
    /// </summary>
    public async Task SendCrdtUpdate(string articleId, byte[] update)
    {
        ValidateCrdtPayload(articleId, update);

        if (ConnectionRoomBindings.TryGetValue(Context.ConnectionId, out var boundRoom) && _classroomTracker != null)
        {
            var (userId, _, role) = HubIdentityHelper.ExtractIdentity(Context);
            var isPrivileged = string.Equals(role, AuthConstants.Roles.Host, StringComparison.OrdinalIgnoreCase)
                               || string.Equals(role, AuthConstants.Roles.Presenter, StringComparison.OrdinalIgnoreCase);

            if (!isPrivileged && !_classroomTracker.CanUserInteract(boundRoom, userId))
            {
                throw new HubException("Bạn chưa được Giảng viên cấp quyền tương tác để chỉnh sửa tài liệu đồng biên tập.");
            }
        }

        var normalizedId = articleId.Trim();

        _presenceCache?.AppendCrdtUpdate(normalizedId, update);

        await Clients.OthersInGroup(GetDocumentGroup(normalizedId))
            .SendAsync("ReceiveCrdtUpdate", Context.ConnectionId, normalizedId, update);
    }

    /// <summary>
    /// Lấy các delta nhị phân Yjs đang nằm trên RAM (nếu có) khi kết nối mới tham gia phiên đồng biên tập.
    /// </summary>
    public Task<IReadOnlyList<byte[]>> GetBufferedCrdtUpdates(string articleId)
    {
        if (string.IsNullOrWhiteSpace(articleId))
        {
            return Task.FromResult<IReadOnlyList<byte[]>>(Array.Empty<byte[]>());
        }

        var updates = _presenceCache?.GetCrdtUpdates(articleId.Trim()) ?? Array.Empty<byte[]>();
        return Task.FromResult(updates);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        ConnectionRoomBindings.TryRemove(Context.ConnectionId, out _);
        _presenceCache?.RemoveConnectionFromAllArticles(Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    private static void ValidateCrdtPayload(string articleId, byte[] payload)
    {
        if (string.IsNullOrWhiteSpace(articleId))
        {
            throw new HubException("Mã tài liệu (articleId) không được để trống.");
        }

        if (payload == null || payload.Length == 0)
        {
            throw new HubException("Gói tin nhị phân Yjs CRDT không được rỗng.");
        }

        if (payload.Length > MaxCrdtFrameBytes)
        {
            throw new HubException("Kích thước gói tin nhị phân Yjs CRDT vượt quá giới hạn 1MB.");
        }
    }

    private static string GetDocumentGroup(string articleId) => $"doc:{articleId.Trim()}";
}
