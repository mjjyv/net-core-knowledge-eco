using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Ecosystem.Domain.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Ecosystem.Application.Services;

/// <summary>
/// Triển khai dịch vụ quản lý Phiên Lớp Học Trực Tuyến (ClassroomSessions &amp; SessionParticipants - Phase 16).
/// </summary>
public class ClassroomSessionService : IClassroomSessionService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<ClassroomSessionService> _logger;

    public ClassroomSessionService(
        IUnitOfWork unitOfWork,
        ILogger<ClassroomSessionService>? logger = null)
    {
        _unitOfWork = unitOfWork;
        _logger = logger ?? NullLogger<ClassroomSessionService>.Instance;
    }

    public async Task<IReadOnlyList<ClassroomSessionResponseDto>> GetSessionsAsync(
        bool activeOnly = false,
        CancellationToken cancellationToken = default)
    {
        var sessions = await _unitOfWork.ClassroomSessions.GetSessionsAsync(activeOnly, cancellationToken);
        return sessions.Select(MapToResponseDto).ToList();
    }

    public async Task<ClassroomSessionDetailResponseDto?> GetByRoomCodeAsync(
        string roomCode,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            return null;
        }

        var session = await _unitOfWork.ClassroomSessions.GetByRoomCodeAsync(
            roomCode.Trim().ToUpperInvariant(),
            asNoTracking: true,
            cancellationToken);

        return session == null ? null : MapToDetailDto(session);
    }

    public async Task<ClassroomSessionDetailResponseDto> CreateAsync(
        Guid hostUserId,
        ClassroomSessionCreateDto dto,
        CancellationToken cancellationToken = default)
    {
        if (dto.ArticleId.HasValue)
        {
            var articleExists = await _unitOfWork.Articles.AnyAsync(a => a.Id == dto.ArticleId.Value, cancellationToken);
            if (!articleExists)
            {
                throw new KeyNotFoundException($"Không tìm thấy bài viết với ID {dto.ArticleId.Value}.");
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

        var now = DateTime.UtcNow;
        var session = new ClassroomSession
        {
            Id = Guid.NewGuid(),
            HostId = host.Id,
            ArticleId = dto.ArticleId,
            RoomCode = roomCode,
            Title = dto.Title.Trim(),
            Status = dto.StartImmediately ? SessionStatus.Active : SessionStatus.Scheduled,
            IsSpotlightActive = false,
            StartedAt = dto.StartImmediately ? now : null,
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

        _logger.LogInformation("Đã tạo phiên lớp học {RoomCode} bởi Host {HostId}", roomCode, hostUserId);
        return (await GetByRoomCodeAsync(roomCode, cancellationToken))!;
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
        _unitOfWork.ClassroomSessions.Update(session);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await GetByRoomCodeAsync(session.RoomCode, cancellationToken);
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

        return await GetByRoomCodeAsync(session.RoomCode, cancellationToken);
    }

    public async Task<SessionParticipantResponseDto?> JoinSessionAsync(
        string roomCode,
        Guid userId,
        UserRole role,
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

        var user = await _unitOfWork.Users.GetByIdAsync(userId, cancellationToken)
            ?? throw new KeyNotFoundException($"Không tìm thấy người dùng với ID {userId}.");

        var existing = await _unitOfWork.ClassroomSessions.GetParticipantAsync(session.Id, userId, cancellationToken);
        if (existing == null)
        {
            var participant = new SessionParticipant
            {
                Id = Guid.NewGuid(),
                SessionId = session.Id,
                UserId = userId,
                Role = role,
                CanInteract = role is UserRole.Host or UserRole.Presenter,
                JoinedAtUtc = DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow
            };
            await _unitOfWork.ClassroomSessions.AddParticipantAsync(participant, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);

            participant.User = user;
            return MapParticipantDto(participant);
        }

        existing.Role = role;
        if (role is UserRole.Host or UserRole.Presenter)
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
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var user = await _unitOfWork.Users.GetByIdAsync(dto.UserId, cancellationToken);
        if (user != null)
        {
            participant.User = user;
        }

        return MapParticipantDto(participant);
    }

    private static void EnsureSessionHostOrAdmin(ClassroomSession session, Guid actorUserId, bool isHostRole)
    {
        if (!isHostRole && session.HostId != actorUserId)
        {
            throw new UnauthorizedAccessException("Chỉ chủ phòng (Host) hoặc Quản trị viên mới có quyền điều phối phiên lớp học này.");
        }
    }

    private static ClassroomSessionResponseDto MapToResponseDto(ClassroomSession s) => new()
    {
        Id = s.Id,
        HostId = s.HostId,
        HostName = s.Host != null && !string.IsNullOrEmpty(s.Host.FullName)
            ? s.Host.FullName
            : (s.Host?.Username ?? string.Empty),
        ArticleId = s.ArticleId,
        RoomCode = s.RoomCode,
        Title = s.Title,
        Status = s.Status,
        IsSpotlightActive = s.IsSpotlightActive,
        ActiveBlockId = s.ActiveBlockId,
        StartedAt = s.StartedAt,
        EndedAt = s.EndedAt,
        ParticipantCount = s.Participants?.Count ?? 0,
        CreatedAt = s.CreatedAt
    };

    private static ClassroomSessionDetailResponseDto MapToDetailDto(ClassroomSession s) => new()
    {
        Id = s.Id,
        HostId = s.HostId,
        HostName = s.Host != null && !string.IsNullOrEmpty(s.Host.FullName)
            ? s.Host.FullName
            : (s.Host?.Username ?? string.Empty),
        ArticleId = s.ArticleId,
        RoomCode = s.RoomCode,
        Title = s.Title,
        Status = s.Status,
        IsSpotlightActive = s.IsSpotlightActive,
        ActiveBlockId = s.ActiveBlockId,
        StartedAt = s.StartedAt,
        EndedAt = s.EndedAt,
        ParticipantCount = s.Participants?.Count ?? 0,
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
