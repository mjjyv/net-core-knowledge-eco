using System.Security.Cryptography;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Ecosystem.Domain.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Ecosystem.Application.Services;

/// <summary>
/// Triển khai dịch vụ quản lý Phiên Lớp Học Trực Tuyến (ClassroomSessions &amp; SessionParticipants).
/// Hỗ trợ mật khẩu phòng, thời hạn mở phòng, tự động đóng khi hết hạn/không có người học và gắn bài viết bằng URL.
/// </summary>
public class ClassroomSessionService : IClassroomSessionService
{
    private static readonly TimeSpan IdleAutoCloseThreshold = TimeSpan.FromMinutes(15);

    private readonly IUnitOfWork _unitOfWork;
    private readonly IClassroomPresenceTracker? _presenceTracker;
    private readonly ILogger<ClassroomSessionService> _logger;

    public ClassroomSessionService(
        IUnitOfWork unitOfWork,
        ILogger<ClassroomSessionService>? logger = null,
        IClassroomPresenceTracker? presenceTracker = null)
    {
        _unitOfWork = unitOfWork;
        _logger = logger ?? NullLogger<ClassroomSessionService>.Instance;
        _presenceTracker = presenceTracker;
    }

    public async Task<IReadOnlyList<ClassroomSessionResponseDto>> GetSessionsAsync(
        bool activeOnly = false,
        CancellationToken cancellationToken = default)
    {
        await CloseExpiredOrIdleSessionsAsync(cancellationToken);
        var sessions = await _unitOfWork.ClassroomSessions.GetSessionsAsync(activeOnly, cancellationToken);
        return sessions.Select(s => MapToResponseDto(s, includePasscode: false)).ToList();
    }

    public Task<ClassroomSessionDetailResponseDto?> GetByRoomCodeAsync(
        string roomCode,
        CancellationToken cancellationToken = default) =>
        GetByRoomCodeAsync(roomCode, requesterUserId: null, isAdmin: false, cancellationToken);

    public async Task<ClassroomSessionDetailResponseDto?> GetByRoomCodeAsync(
        string roomCode,
        Guid? requesterUserId,
        bool isAdmin,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            return null;
        }

        var normalizedCode = roomCode.Trim().ToUpperInvariant();
        var session = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(
            normalizedCode,
            asNoTracking: true,
            cancellationToken);

        if (session == null)
        {
            return null;
        }

        var canSeePasscode = isAdmin || (requesterUserId.HasValue && requesterUserId.Value == session.HostId);
        return MapToDetailDto(session, canSeePasscode);
    }

    public async Task<ClassroomSessionDetailResponseDto> CreateAsync(
        Guid hostUserId,
        ClassroomSessionCreateDto dto,
        CancellationToken cancellationToken = default)
    {
        var resolvedArticleId = dto.ArticleId;

        if (!resolvedArticleId.HasValue && !string.IsNullOrWhiteSpace(dto.ArticleUrl))
        {
            var extractedSlug = ExtractSlugFromArticleInput(dto.ArticleUrl);
            if (string.IsNullOrWhiteSpace(extractedSlug))
            {
                throw new KeyNotFoundException($"URL bài viết '{dto.ArticleUrl}' không hợp lệ. Vui lòng dùng đường dẫn dạng /articles/<slug>.");
            }

            var linkedArticle = await _unitOfWork.Articles.GetBySlugWithHierarchyAsync(
                extractedSlug,
                asNoTracking: true,
                cancellationToken);
            if (linkedArticle == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài viết ứng với đường dẫn '{dto.ArticleUrl}'.");
            }

            resolvedArticleId = linkedArticle.Id;
        }
        else if (resolvedArticleId.HasValue)
        {
            var articleExists = await _unitOfWork.Articles.AnyAsync(a => a.Id == resolvedArticleId.Value, cancellationToken);
            if (!articleExists)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài viết với ID {resolvedArticleId.Value}.");
            }
        }

        var host = await _unitOfWork.Users.GetByIdAsync(hostUserId, cancellationToken)
            ?? throw new KeyNotFoundException($"Không tìm thấy người dùng với ID {hostUserId}.");

        var roomCode = string.IsNullOrWhiteSpace(dto.RoomCode)
            ? $"CLS{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}"
            : dto.RoomCode.Trim().ToUpperInvariant();

        if (await _unitOfWork.ClassroomSessions.RoomCodeExistsAsync(roomCode, null, cancellationToken))
        {
            throw new InvalidOperationException($"Mã phòng học '{roomCode}' đã tồn tại.");
        }

        var passcode = string.IsNullOrWhiteSpace(dto.RoomPasscode)
            ? GenerateRoomPasscode()
            : dto.RoomPasscode.Trim();

        var durationMinutes = dto.DurationMinutes is >= 15 and <= 480 ? dto.DurationMinutes : 60;
        var now = DateTime.UtcNow;

        var session = new ClassroomSession
        {
            Id = Guid.NewGuid(),
            HostId = host.Id,
            ArticleId = resolvedArticleId,
            RoomCode = roomCode,
            RoomPasscode = passcode,
            Title = dto.Title.Trim(),
            Status = dto.StartImmediately ? SessionStatus.Active : SessionStatus.Scheduled,
            IsSpotlightActive = false,
            DurationMinutes = durationMinutes,
            StartedAt = dto.StartImmediately ? now : null,
            ExpiresAtUtc = dto.StartImmediately ? now.AddMinutes(durationMinutes) : null,
            LastActivityAtUtc = now,
            CreatedAt = now
        };

        await _unitOfWork.ClassroomSessions.AddAsync(session, cancellationToken);

        var hostParticipant = new SessionParticipant
        {
            Id = Guid.NewGuid(),
            SessionId = session.Id,
            UserId = host.Id,
            Role = host.Role,
            CanInteract = true,
            JoinedAtUtc = now,
            CreatedAt = now
        };
        await _unitOfWork.ClassroomSessions.AddParticipantAsync(hostParticipant, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Đã tạo phiên lớp học {RoomCode} (thời lượng {Duration}m) bởi User {HostId}", roomCode, durationMinutes, hostUserId);
        return (await GetByRoomCodeAsync(roomCode, hostUserId, isAdmin: true, cancellationToken))!;
    }

    public async Task<ClassroomSessionDetailResponseDto?> UpdateSpotlightAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        SpotlightUpdateDto dto,
        CancellationToken cancellationToken = default)
    {
        var session = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(
            roomCode.Trim().ToUpperInvariant(),
            asNoTracking: false,
            cancellationToken);

        if (session == null)
        {
            return null;
        }

        EnsureSessionHostOrAdmin(session, actorUserId, isHostRole);

        session.IsSpotlightActive = dto.IsSpotlightActive;
        session.ActiveBlockId = string.IsNullOrWhiteSpace(dto.ActiveBlockId) ? null : dto.ActiveBlockId.Trim();
        session.LastActivityAtUtc = DateTime.UtcNow;
        _unitOfWork.ClassroomSessions.Update(session);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await GetByRoomCodeAsync(session.RoomCode, actorUserId, isHostRole, cancellationToken);
    }

    public async Task<ClassroomSessionDetailResponseDto?> EndSessionAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        CancellationToken cancellationToken = default)
    {
        var session = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(
            roomCode.Trim().ToUpperInvariant(),
            asNoTracking: false,
            cancellationToken);

        if (session == null)
        {
            return null;
        }

        EnsureSessionHostOrAdmin(session, actorUserId, isHostRole);

        session.Status = SessionStatus.Completed;
        session.IsSpotlightActive = false;
        session.EndedAt = DateTime.UtcNow;
        _unitOfWork.ClassroomSessions.Update(session);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await GetByRoomCodeAsync(session.RoomCode, actorUserId, isHostRole, cancellationToken);
    }

    public Task<SessionParticipantResponseDto?> JoinSessionAsync(
        string roomCode,
        Guid userId,
        UserRole role,
        CancellationToken cancellationToken = default) =>
        JoinSessionAsync(roomCode, userId, role, passcode: null, cancellationToken);

    public async Task<SessionParticipantResponseDto?> JoinSessionAsync(
        string roomCode,
        Guid userId,
        UserRole role,
        string? passcode,
        CancellationToken cancellationToken = default)
    {
        var session = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(
            roomCode.Trim().ToUpperInvariant(),
            asNoTracking: false,
            cancellationToken);

        if (session == null)
        {
            return null;
        }

        var now = DateTime.UtcNow;
        if (session.Status == SessionStatus.Active && session.ExpiresAtUtc.HasValue && session.ExpiresAtUtc.Value <= now)
        {
            session.Status = SessionStatus.Completed;
            session.IsSpotlightActive = false;
            session.EndedAt = now;
            _unitOfWork.ClassroomSessions.Update(session);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new InvalidOperationException($"Phòng học '{session.RoomCode}' đã hết thời hạn và tự động đóng.");
        }

        if (session.Status is SessionStatus.Completed or SessionStatus.Cancelled)
        {
            throw new InvalidOperationException($"Phòng học '{session.RoomCode}' đã kết thúc.");
        }

        var isOwnerOrAdmin = session.HostId == userId || role == UserRole.Host;
        var existing = await _unitOfWork.ClassroomSessions.GetParticipantAsync(session.Id, userId, cancellationToken);

        if (!isOwnerOrAdmin && existing == null && !string.IsNullOrWhiteSpace(session.RoomPasscode))
        {
            if (string.IsNullOrWhiteSpace(passcode) ||
                !string.Equals(passcode.Trim(), session.RoomPasscode, StringComparison.Ordinal))
            {
                throw new UnauthorizedAccessException("Phòng học yêu cầu mật khẩu hoặc mật khẩu chưa chính xác.");
            }
        }

        var user = await _unitOfWork.Users.GetByIdAsync(userId, cancellationToken)
            ?? throw new KeyNotFoundException($"Không tìm thấy người dùng với ID {userId}.");

        session.LastActivityAtUtc = now;
        _unitOfWork.ClassroomSessions.Update(session);

        if (existing == null)
        {
            var participant = new SessionParticipant
            {
                Id = Guid.NewGuid(),
                SessionId = session.Id,
                UserId = userId,
                Role = role,
                CanInteract = isOwnerOrAdmin || role is UserRole.Host or UserRole.Presenter,
                JoinedAtUtc = now,
                CreatedAt = now
            };
            await _unitOfWork.ClassroomSessions.AddParticipantAsync(participant, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            participant.User = user;
            return MapParticipantDto(participant);
        }

        existing.Role = role;
        if (isOwnerOrAdmin || role is UserRole.Host or UserRole.Presenter)
        {
            existing.CanInteract = true;
            existing.PermissionExpiresAtUtc = null;
        }
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        existing.User = user;
        return MapParticipantDto(existing);
    }

    public async Task<SessionParticipantResponseDto?> SetParticipantInteractionAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        GrantInteractionDto dto,
        CancellationToken cancellationToken = default)
    {
        var session = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(
            roomCode.Trim().ToUpperInvariant(),
            asNoTracking: false,
            cancellationToken);

        if (session == null)
        {
            return null;
        }

        EnsureSessionHostOrAdmin(session, actorUserId, isHostRole);

        var participant = await _unitOfWork.ClassroomSessions.GetParticipantAsync(session.Id, dto.UserId, cancellationToken);
        if (participant == null)
        {
            throw new KeyNotFoundException($"Người dùng {dto.UserId} chưa tham gia phòng {session.RoomCode}.");
        }

        participant.CanInteract = dto.CanInteract;
        participant.PermissionExpiresAtUtc = dto.CanInteract
            ? DateTime.UtcNow.AddSeconds(dto.DurationSeconds)
            : null;
        session.LastActivityAtUtc = DateTime.UtcNow;
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var user = await _unitOfWork.Users.GetByIdAsync(dto.UserId, cancellationToken);
        if (user != null)
        {
            participant.User = user;
        }

        return MapParticipantDto(participant);
    }

    public async Task<int> CloseExpiredOrIdleSessionsAsync(CancellationToken cancellationToken = default)
    {
        var activeSessions = await _unitOfWork.ClassroomSessions.GetSessionsAsync(activeOnly: true, cancellationToken);
        if (activeSessions.Count == 0)
        {
            return 0;
        }

        var now = DateTime.UtcNow;
        var closedCount = 0;

        foreach (var session in activeSessions)
        {
            var activeOnline = _presenceTracker?.GetRoomParticipants(session.RoomCode).Count ?? 0;
            if (activeOnline > 0)
            {
                if (session.ExpiresAtUtc.HasValue && session.ExpiresAtUtc.Value <= now)
                {
                    await CloseTrackedSessionAsync(session.RoomCode, now, cancellationToken);
                    closedCount++;
                }
                continue;
            }

            var isExpired = session.ExpiresAtUtc.HasValue && session.ExpiresAtUtc.Value <= now;
            var lastRef = session.LastActivityAtUtc > DateTime.MinValue
                ? session.LastActivityAtUtc
                : (session.StartedAt ?? session.CreatedAt);
            var isIdleEmpty = (now - lastRef) >= IdleAutoCloseThreshold;

            if (isExpired || isIdleEmpty)
            {
                await CloseTrackedSessionAsync(session.RoomCode, now, cancellationToken);
                closedCount++;
            }
        }

        return closedCount;
    }

    private async Task CloseTrackedSessionAsync(string roomCode, DateTime now, CancellationToken cancellationToken)
    {
        var tracked = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(roomCode, asNoTracking: false, cancellationToken);
        if (tracked == null || tracked.Status != SessionStatus.Active)
        {
            return;
        }

        tracked.Status = SessionStatus.Completed;
        tracked.IsSpotlightActive = false;
        tracked.EndedAt = now;
        _unitOfWork.ClassroomSessions.Update(tracked);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Đã tự động đóng phòng học {RoomCode} do hết thời hạn hoặc không còn người học.", roomCode);
    }

    public static string? ExtractSlugFromArticleInput(string input)
    {
        var trimmed = input.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
            (uri.Scheme.Equals("http", StringComparison.OrdinalIgnoreCase) ||
             uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase)))
        {
            trimmed = uri.AbsolutePath;
        }

        var queryIdx = trimmed.IndexOfAny(new[] { '?', '#' });
        if (queryIdx >= 0)
        {
            trimmed = trimmed[..queryIdx];
        }

        trimmed = trimmed.Trim('/');
        if (trimmed.StartsWith("articles/", StringComparison.OrdinalIgnoreCase))
        {
            trimmed = trimmed["articles/".Length..];
        }

        var segments = trimmed.Split('/', StringSplitOptions.RemoveEmptyEntries);
        return segments.Length > 0 ? Uri.UnescapeDataString(segments[^1]) : null;
    }

    private static string GenerateRoomPasscode()
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        Span<char> buffer = stackalloc char[6];
        for (var i = 0; i < buffer.Length; i++)
        {
            buffer[i] = chars[RandomNumberGenerator.GetInt32(chars.Length)];
        }
        return new string(buffer);
    }

    private static void EnsureSessionHostOrAdmin(ClassroomSession session, Guid actorUserId, bool isHostRole)
    {
        if (!isHostRole && session.HostId != actorUserId)
        {
            throw new UnauthorizedAccessException("Chỉ chủ phòng (Host) hoặc Quản trị viên mới có quyền điều phối phiên lớp học này.");
        }
    }

    private ClassroomSessionResponseDto MapToResponseDto(ClassroomSession s, bool includePasscode) => new()
    {
        Id = s.Id,
        HostId = s.HostId,
        HostName = s.Host != null && !string.IsNullOrEmpty(s.Host.FullName)
            ? s.Host.FullName
            : (s.Host?.Username ?? string.Empty),
        ArticleId = s.ArticleId,
        RoomCode = s.RoomCode,
        HasPassword = !string.IsNullOrWhiteSpace(s.RoomPasscode),
        RoomPasscode = includePasscode ? s.RoomPasscode : null,
        Title = s.Title,
        Status = s.Status,
        IsSpotlightActive = s.IsSpotlightActive,
        ActiveBlockId = s.ActiveBlockId,
        DurationMinutes = s.DurationMinutes,
        StartedAt = s.StartedAt,
        ExpiresAtUtc = s.ExpiresAtUtc,
        EndedAt = s.EndedAt,
        ParticipantCount = s.Participants?.Count ?? 0,
        ActiveParticipantCount = _presenceTracker?.GetRoomParticipants(s.RoomCode).Count ?? 0,
        CreatedAt = s.CreatedAt
    };

    private ClassroomSessionDetailResponseDto MapToDetailDto(ClassroomSession s, bool includePasscode) => new()
    {
        Id = s.Id,
        HostId = s.HostId,
        HostName = s.Host != null && !string.IsNullOrEmpty(s.Host.FullName)
            ? s.Host.FullName
            : (s.Host?.Username ?? string.Empty),
        ArticleId = s.ArticleId,
        RoomCode = s.RoomCode,
        HasPassword = !string.IsNullOrWhiteSpace(s.RoomPasscode),
        RoomPasscode = includePasscode ? s.RoomPasscode : null,
        Title = s.Title,
        Status = s.Status,
        IsSpotlightActive = s.IsSpotlightActive,
        ActiveBlockId = s.ActiveBlockId,
        DurationMinutes = s.DurationMinutes,
        StartedAt = s.StartedAt,
        ExpiresAtUtc = s.ExpiresAtUtc,
        EndedAt = s.EndedAt,
        ParticipantCount = s.Participants?.Count ?? 0,
        ActiveParticipantCount = _presenceTracker?.GetRoomParticipants(s.RoomCode).Count ?? 0,
        CreatedAt = s.CreatedAt,
        Participants = (s.Participants ?? Array.Empty<SessionParticipant>())
            .OrderBy(p => p.JoinedAtUtc)
            .Select(MapParticipantDto)
            .ToList()
    };

    private static SessionParticipantResponseDto MapParticipantDto(SessionParticipant p) => new()
    {
        UserId = p.UserId,
        Username = p.User?.Username ?? string.Empty,
        FullName = p.User?.FullName ?? string.Empty,
        Role = p.Role,
        CanInteract = p.CanInteract,
        PermissionExpiresAtUtc = p.PermissionExpiresAtUtc,
        JoinedAtUtc = p.JoinedAtUtc
    };
}
