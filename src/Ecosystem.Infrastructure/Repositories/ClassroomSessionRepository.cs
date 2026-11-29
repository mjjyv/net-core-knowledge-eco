using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Ecosystem.Domain.Interfaces;
using Ecosystem.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.Infrastructure.Repositories;

/// <summary>
/// Repository chuyên biệt cho thực thể Phiên Lớp Học (ClassroomSession) và Thành viên (SessionParticipant).
/// </summary>
public class ClassroomSessionRepository : GenericRepository<ClassroomSession>, IClassroomSessionRepository
{
    public ClassroomSessionRepository(ApplicationDbContext context) : base(context)
    {
    }

    public async Task<IReadOnlyList<ClassroomSession>> GetSessionsAsync(
        bool activeOnly = false,
        CancellationToken cancellationToken = default)
    {
        var query = _dbSet
            .AsNoTracking()
            .AsSplitQuery()
            .Include(s => s.Host)
            .Include(s => s.Participants)
            .AsQueryable();

        if (activeOnly)
        {
            query = query.Where(s => s.EndedAt == null && s.Status != SessionStatus.Completed && s.Status != SessionStatus.Cancelled);
        }

        return await query
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<ClassroomSession?> GetByRoomCodeAsync(
        string roomCode,
        bool asNoTracking = true,
        CancellationToken cancellationToken = default)
    {
        var normalized = roomCode.Trim().ToUpperInvariant();
        var query = _dbSet
            .AsSplitQuery()
            .Include(s => s.Host)
            .Include(s => s.Participants)
                .ThenInclude(p => p.User)
            .AsQueryable();

        if (asNoTracking)
        {
            query = query.AsNoTracking();
        }

        return await query.FirstOrDefaultAsync(s => s.RoomCode == normalized, cancellationToken);
    }

    public async Task<bool> RoomCodeExistsAsync(
        string roomCode,
        Guid? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        var normalized = roomCode.Trim().ToUpperInvariant();
        var query = _dbSet.IgnoreQueryFilters().AsQueryable();

        if (excludeId.HasValue)
        {
            query = query.Where(s => s.Id != excludeId.Value);
        }

        return await query.AnyAsync(s => s.RoomCode == normalized, cancellationToken);
    }

    public async Task<SessionParticipant?> GetParticipantAsync(
        Guid sessionId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        return await _context.SessionParticipants
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.SessionId == sessionId && p.UserId == userId, cancellationToken);
    }

    public async Task AddParticipantAsync(
        SessionParticipant participant,
        CancellationToken cancellationToken = default)
    {
        await _context.SessionParticipants.AddAsync(participant, cancellationToken);
    }

    public async Task<IReadOnlyList<SessionParticipant>> GetParticipantsBySessionIdAsync(
        Guid sessionId,
        CancellationToken cancellationToken = default)
    {
        return await _context.SessionParticipants
            .AsNoTracking()
            .Include(p => p.User)
            .Where(p => p.SessionId == sessionId)
            .OrderBy(p => p.JoinedAtUtc)
            .ToListAsync(cancellationToken);
    }
}
