using System.Text.Json;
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
/// Hỗ trợ xác nhận vào phòng từ chủ phòng (Host Admission), danh sách nhiều bài viết (Playlist),
/// thêm bài viết bằng URL trực tiếp trong lớp và tự động đóng phòng khi hết hạn/không có người học.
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
        return sessions.Select(MapToResponseDto).ToList();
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

        return await MapToDetailDtoAsync(session, cancellationToken);
    }

    public async Task<ClassroomSessionDetailResponseDto> CreateAsync(
        Guid hostUserId,
        ClassroomSessionCreateDto dto,
        CancellationToken cancellationToken = default)
    {
        var resolvedArticleIds = new List<Guid>();

        if (dto.ArticleId.HasValue)
        {
            await ResolveAndAppendArticleByIdAsync(dto.ArticleId.Value, resolvedArticleIds, cancellationToken);
        }

        if (!string.IsNullOrWhiteSpace(dto.ArticleUrl))
        {
            await ResolveAndAppendArticleByUrlAsync(dto.ArticleUrl, resolvedArticleIds, cancellationToken);
        }

        if (dto.ArticleIds is { Count: > 0 })
        {
            foreach (var id in dto.ArticleIds)
            {
                if (id != Guid.Empty)
                {
                    await ResolveAndAppendArticleByIdAsync(id, resolvedArticleIds, cancellationToken);
                }
            }
        }

        if (dto.ArticleUrls is { Count: > 0 })
        {
            foreach (var url in dto.ArticleUrls)
            {
                if (!string.IsNullOrWhiteSpace(url))
                {
                    await ResolveAndAppendArticleByUrlAsync(url, resolvedArticleIds, cancellationToken);
                }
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

        var durationMinutes = dto.DurationMinutes is >= 15 and <= 480 ? dto.DurationMinutes : 60;
        var now = DateTime.UtcNow;

        var session = new ClassroomSession
        {
            Id = Guid.NewGuid(),
            HostId = host.Id,
            ArticleId = resolvedArticleIds.Count > 0 ? resolvedArticleIds[0] : null,
            ArticleIdsJson = SerializeArticleIds(resolvedArticleIds),
            RoomCode = roomCode,
            RoomPasscode = null,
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
            AdmissionStatus = ParticipantAdmissionStatus.Approved,
            CanInteract = true,
            JoinedAtUtc = now,
            CreatedAt = now
        };
        await _unitOfWork.ClassroomSessions.AddParticipantAsync(hostParticipant, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _logger.LogInformation(
            "Đã tạo phiên lớp học {RoomCode} (thời lượng {Duration}m, {ArticleCount} bài viết) bởi User {HostId}",
            roomCode, durationMinutes, resolvedArticleIds.Count, hostUserId);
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
                AdmissionStatus = isOwnerOrAdmin
                    ? ParticipantAdmissionStatus.Approved
                    : ParticipantAdmissionStatus.Pending,
                CanInteract = isOwnerOrAdmin,
                JoinedAtUtc = now,
                CreatedAt = now
            };
            await _unitOfWork.ClassroomSessions.AddParticipantAsync(participant, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            participant.User = user;
            return MapParticipantDto(participant);
        }

        existing.Role = role;
        if (isOwnerOrAdmin)
        {
            existing.AdmissionStatus = ParticipantAdmissionStatus.Approved;
            existing.CanInteract = true;
            existing.PermissionExpiresAtUtc = null;
        }
        else if (existing.AdmissionStatus == ParticipantAdmissionStatus.Rejected)
        {
            // Cho phép học viên gửi lại yêu cầu xin vào phòng sau khi bị từ chối
            existing.AdmissionStatus = ParticipantAdmissionStatus.Pending;
            existing.CanInteract = false;
            existing.PermissionExpiresAtUtc = null;
        }
        else if (existing.AdmissionStatus == ParticipantAdmissionStatus.Approved && role == UserRole.Presenter)
        {
            existing.CanInteract = true;
            existing.PermissionExpiresAtUtc = null;
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        existing.User = user;
        return MapParticipantDto(existing);
    }

    public async Task<SessionParticipantResponseDto?> RespondAdmissionAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        RespondAdmissionDto dto,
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
            throw new KeyNotFoundException($"Người dùng {dto.UserId} chưa gửi yêu cầu vào phòng {session.RoomCode}.");
        }

        participant.AdmissionStatus = dto.Approve
            ? ParticipantAdmissionStatus.Approved
            : ParticipantAdmissionStatus.Rejected;

        if (!dto.Approve)
        {
            participant.CanInteract = false;
            participant.PermissionExpiresAtUtc = null;
        }
        else if (participant.Role is UserRole.Host or UserRole.Presenter)
        {
            participant.CanInteract = true;
        }

        session.LastActivityAtUtc = DateTime.UtcNow;
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var user = await _unitOfWork.Users.GetByIdAsync(dto.UserId, cancellationToken);
        if (user != null)
        {
            participant.User = user;
        }

        return MapParticipantDto(participant);
    }

    public async Task<ClassroomSessionDetailResponseDto?> AddArticleAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        AddClassroomArticleDto dto,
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

        if (session.Status is SessionStatus.Completed or SessionStatus.Cancelled)
        {
            throw new InvalidOperationException($"Phòng học '{session.RoomCode}' đã kết thúc.");
        }

        var isModerator = isHostRole || session.HostId == actorUserId;
        if (!isModerator)
        {
            var participant = await _unitOfWork.ClassroomSessions.GetParticipantAsync(session.Id, actorUserId, cancellationToken);
            if (participant == null || participant.AdmissionStatus != ParticipantAdmissionStatus.Approved)
            {
                throw new UnauthorizedAccessException("Chỉ chủ phòng hoặc thành viên đã được duyệt vào phòng mới có thể thêm bài viết.");
            }
        }

        var currentIds = ParseArticleIds(session);
        Guid resolvedId;
        if (dto.ArticleId.HasValue && dto.ArticleId.Value != Guid.Empty)
        {
            var exists = await _unitOfWork.Articles.AnyAsync(a => a.Id == dto.ArticleId.Value, cancellationToken);
            if (!exists)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài viết với ID {dto.ArticleId.Value}.");
            }
            resolvedId = dto.ArticleId.Value;
        }
        else if (!string.IsNullOrWhiteSpace(dto.ArticleUrl))
        {
            var slug = ExtractSlugFromArticleInput(dto.ArticleUrl);
            if (string.IsNullOrWhiteSpace(slug))
            {
                throw new KeyNotFoundException($"URL bài viết '{dto.ArticleUrl}' không hợp lệ. Vui lòng dùng đường dẫn dạng /articles/<slug>.");
            }

            var article = await _unitOfWork.Articles.GetBySlugWithHierarchyAsync(slug, asNoTracking: true, cancellationToken)
                ?? throw new KeyNotFoundException($"Không tìm thấy bài viết ứng với đường dẫn '{dto.ArticleUrl}'.");
            resolvedId = article.Id;
        }
        else
        {
            throw new ArgumentException("Vui lòng cung cấp ArticleId hoặc ArticleUrl để thêm vào phòng học.");
        }

        if (!currentIds.Contains(resolvedId))
        {
            currentIds.Add(resolvedId);
            session.ArticleIdsJson = SerializeArticleIds(currentIds);
        }

        if (!session.ArticleId.HasValue || (dto.MakeActive && isModerator))
        {
            session.ArticleId = resolvedId;
        }

        session.LastActivityAtUtc = DateTime.UtcNow;
        _unitOfWork.ClassroomSessions.Update(session);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await GetByRoomCodeAsync(session.RoomCode, actorUserId, isHostRole, cancellationToken);
    }

    public async Task<ClassroomSessionDetailResponseDto?> SetActiveArticleAsync(
        string roomCode,
        Guid actorUserId,
        bool isHostRole,
        Guid articleId,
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

        var articleExists = await _unitOfWork.Articles.AnyAsync(a => a.Id == articleId, cancellationToken);
        if (!articleExists)
        {
            throw new KeyNotFoundException($"Không tìm thấy bài viết với ID {articleId}.");
        }

        var currentIds = ParseArticleIds(session);
        if (!currentIds.Contains(articleId))
        {
            currentIds.Add(articleId);
            session.ArticleIdsJson = SerializeArticleIds(currentIds);
        }

        session.ArticleId = articleId;
        session.LastActivityAtUtc = DateTime.UtcNow;
        _unitOfWork.ClassroomSessions.Update(session);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await GetByRoomCodeAsync(session.RoomCode, actorUserId, isHostRole, cancellationToken);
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

    private async Task ResolveAndAppendArticleByIdAsync(
        Guid articleId,
        List<Guid> target,
        CancellationToken cancellationToken)
    {
        if (target.Contains(articleId))
        {
            return;
        }

        var articleExists = await _unitOfWork.Articles.AnyAsync(a => a.Id == articleId, cancellationToken);
        if (!articleExists)
        {
            throw new KeyNotFoundException($"Không tìm thấy bài viết với ID {articleId}.");
        }

        target.Add(articleId);
    }

    private async Task ResolveAndAppendArticleByUrlAsync(
        string articleUrl,
        List<Guid> target,
        CancellationToken cancellationToken)
    {
        var extractedSlug = ExtractSlugFromArticleInput(articleUrl);
        if (string.IsNullOrWhiteSpace(extractedSlug))
        {
            throw new KeyNotFoundException($"URL bài viết '{articleUrl}' không hợp lệ. Vui lòng dùng đường dẫn dạng /articles/<slug>.");
        }

        var linkedArticle = await _unitOfWork.Articles.GetBySlugWithHierarchyAsync(
            extractedSlug,
            asNoTracking: true,
            cancellationToken);
        if (linkedArticle == null)
        {
            throw new KeyNotFoundException($"Không tìm thấy bài viết ứng với đường dẫn '{articleUrl}'.");
        }

        if (!target.Contains(linkedArticle.Id))
        {
            target.Add(linkedArticle.Id);
        }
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

    public static List<Guid> ParseArticleIds(ClassroomSession session)
    {
        var list = new List<Guid>();
        if (!string.IsNullOrWhiteSpace(session.ArticleIdsJson))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<List<Guid>>(session.ArticleIdsJson);
                if (parsed != null)
                {
                    foreach (var id in parsed)
                    {
                        if (id != Guid.Empty && !list.Contains(id))
                        {
                            list.Add(id);
                        }
                    }
                }
            }
            catch
            {
                // Bỏ qua JSON lỗi, fallback sang ArticleId
            }
        }

        if (session.ArticleId.HasValue && session.ArticleId.Value != Guid.Empty && !list.Contains(session.ArticleId.Value))
        {
            list.Insert(0, session.ArticleId.Value);
        }

        return list;
    }

    private static string SerializeArticleIds(List<Guid> ids) => JsonSerializer.Serialize(ids);

    private static void EnsureSessionHostOrAdmin(ClassroomSession session, Guid actorUserId, bool isHostRole)
    {
        if (!isHostRole && session.HostId != actorUserId)
        {
            throw new UnauthorizedAccessException("Chỉ chủ phòng (Host) hoặc Quản trị viên mới có quyền điều phối phiên lớp học này.");
        }
    }

    private ClassroomSessionResponseDto MapToResponseDto(ClassroomSession s)
    {
        var articleIds = ParseArticleIds(s);
        var participants = s.Participants ?? Array.Empty<SessionParticipant>();
        return new ClassroomSessionResponseDto
        {
            Id = s.Id,
            HostId = s.HostId,
            HostName = s.Host != null && !string.IsNullOrEmpty(s.Host.FullName)
                ? s.Host.FullName
                : (s.Host?.Username ?? string.Empty),
            ArticleId = s.ArticleId ?? (articleIds.Count > 0 ? articleIds[0] : null),
            ArticleCount = articleIds.Count,
            RoomCode = s.RoomCode,
            HasPassword = false,
            RequiresHostApproval = true,
            RoomPasscode = null,
            Title = s.Title,
            Status = s.Status,
            IsSpotlightActive = s.IsSpotlightActive,
            ActiveBlockId = s.ActiveBlockId,
            DurationMinutes = s.DurationMinutes,
            StartedAt = s.StartedAt,
            ExpiresAtUtc = s.ExpiresAtUtc,
            EndedAt = s.EndedAt,
            ParticipantCount = participants.Count(p => p.AdmissionStatus == ParticipantAdmissionStatus.Approved),
            PendingParticipantCount = participants.Count(p => p.AdmissionStatus == ParticipantAdmissionStatus.Pending),
            ActiveParticipantCount = _presenceTracker?.GetRoomParticipants(s.RoomCode).Count ?? 0,
            CreatedAt = s.CreatedAt
        };
    }

    private async Task<ClassroomSessionDetailResponseDto> MapToDetailDtoAsync(
        ClassroomSession s,
        CancellationToken cancellationToken)
    {
        var articleIds = ParseArticleIds(s);
        var articleItems = new List<ClassroomArticleItemDto>();

        if (articleIds.Count > 0 && _unitOfWork.Articles != null)
        {
            var foundArticles = await _unitOfWork.Articles.FindAsync(a => articleIds.Contains(a.Id), cancellationToken);
            var lookup = foundArticles.ToDictionary(a => a.Id);
            foreach (var id in articleIds)
            {
                if (lookup.TryGetValue(id, out var article))
                {
                    articleItems.Add(new ClassroomArticleItemDto
                    {
                        Id = article.Id,
                        Title = article.Title,
                        Slug = article.Slug,
                        Summary = article.Summary,
                        ReadingTimeMinutes = article.ReadingTimeMinutes
                    });
                }
            }
        }

        var participants = s.Participants ?? Array.Empty<SessionParticipant>();

        return new ClassroomSessionDetailResponseDto
        {
            Id = s.Id,
            HostId = s.HostId,
            HostName = s.Host != null && !string.IsNullOrEmpty(s.Host.FullName)
                ? s.Host.FullName
                : (s.Host?.Username ?? string.Empty),
            ArticleId = s.ArticleId ?? (articleIds.Count > 0 ? articleIds[0] : null),
            ArticleCount = articleIds.Count,
            RoomCode = s.RoomCode,
            HasPassword = false,
            RequiresHostApproval = true,
            RoomPasscode = null,
            Title = s.Title,
            Status = s.Status,
            IsSpotlightActive = s.IsSpotlightActive,
            ActiveBlockId = s.ActiveBlockId,
            DurationMinutes = s.DurationMinutes,
            StartedAt = s.StartedAt,
            ExpiresAtUtc = s.ExpiresAtUtc,
            EndedAt = s.EndedAt,
            ParticipantCount = participants.Count(p => p.AdmissionStatus == ParticipantAdmissionStatus.Approved),
            PendingParticipantCount = participants.Count(p => p.AdmissionStatus == ParticipantAdmissionStatus.Pending),
            ActiveParticipantCount = _presenceTracker?.GetRoomParticipants(s.RoomCode).Count ?? 0,
            CreatedAt = s.CreatedAt,
            Participants = participants
                .OrderBy(p => p.JoinedAtUtc)
                .Select(MapParticipantDto)
                .ToList(),
            Articles = articleItems
        };
    }

    private static SessionParticipantResponseDto MapParticipantDto(SessionParticipant p) => new()
    {
        UserId = p.UserId,
        Username = p.User?.Username ?? string.Empty,
        FullName = p.User?.FullName ?? string.Empty,
        Role = p.Role,
        AdmissionStatus = p.AdmissionStatus,
        CanInteract = p.CanInteract,
        PermissionExpiresAtUtc = p.PermissionExpiresAtUtc,
        JoinedAtUtc = p.JoinedAtUtc
    };
}
