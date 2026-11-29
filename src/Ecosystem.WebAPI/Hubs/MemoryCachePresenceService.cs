using System.Collections.Concurrent;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Microsoft.Extensions.Caching.Memory;

namespace Ecosystem.WebAPI.Hubs;

/// <summary>
/// Quản lý bộ nhớ đệm phù du trên RAM (IMemoryCache) cho trạng thái con trỏ (Sliding TTL 30s),
/// trạng thái Spotlight phòng học và bộ đệm delta nhị phân CRDT Yjs (Zero Disk Retention - Phase 17A).
/// </summary>
public class MemoryCachePresenceService : IRealtimePresenceCache
{
    private static readonly TimeSpan CursorSlidingTtl = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan SpotlightSlidingTtl = TimeSpan.FromHours(12);
    private static readonly TimeSpan CrdtBufferSlidingTtl = TimeSpan.FromMinutes(30);
    private const int MaxBufferedUpdatesPerArticle = 512;

    private readonly IMemoryCache _cache;
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _articleConnections = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _connectionArticles = new(StringComparer.Ordinal);

    public MemoryCachePresenceService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public void SetCursorPresence(string articleId, string connectionId, UserCursorDto cursor)
    {
        if (string.IsNullOrWhiteSpace(articleId) || string.IsNullOrWhiteSpace(connectionId))
        {
            return;
        }

        var normArticle = articleId.Trim();
        var cacheKey = BuildCursorKey(normArticle, connectionId);

        var connSet = _articleConnections.GetOrAdd(normArticle, _ => new ConcurrentDictionary<string, byte>(StringComparer.Ordinal));
        connSet[connectionId] = 0;

        var articleSet = _connectionArticles.GetOrAdd(connectionId, _ => new ConcurrentDictionary<string, byte>(StringComparer.Ordinal));
        articleSet[normArticle] = 0;

        var options = new MemoryCacheEntryOptions
        {
            SlidingExpiration = CursorSlidingTtl
        };
        options.RegisterPostEvictionCallback((key, value, reason, state) =>
        {
            if (reason is EvictionReason.Expired or EvictionReason.TokenExpired or EvictionReason.Capacity)
            {
                UntrackKey(normArticle, connectionId);
            }
        });

        _cache.Set(cacheKey, cursor, options);
    }

    public void RemoveCursorPresence(string articleId, string connectionId)
    {
        if (string.IsNullOrWhiteSpace(articleId) || string.IsNullOrWhiteSpace(connectionId))
        {
            return;
        }

        var normArticle = articleId.Trim();
        _cache.Remove(BuildCursorKey(normArticle, connectionId));
        UntrackKey(normArticle, connectionId);
    }

    public void RemoveConnectionFromAllArticles(string connectionId)
    {
        if (string.IsNullOrWhiteSpace(connectionId))
        {
            return;
        }

        if (_connectionArticles.TryRemove(connectionId, out var articles))
        {
            foreach (var articleId in articles.Keys)
            {
                _cache.Remove(BuildCursorKey(articleId, connectionId));
                if (_articleConnections.TryGetValue(articleId, out var connSet))
                {
                    connSet.TryRemove(connectionId, out _);
                }
            }
        }
    }

    public IReadOnlyList<UserCursorDto> GetActiveCursors(string articleId)
    {
        if (string.IsNullOrWhiteSpace(articleId))
        {
            return Array.Empty<UserCursorDto>();
        }

        var normArticle = articleId.Trim();
        if (!_articleConnections.TryGetValue(normArticle, out var connSet))
        {
            return Array.Empty<UserCursorDto>();
        }

        var result = new List<UserCursorDto>();
        foreach (var connId in connSet.Keys)
        {
            if (_cache.TryGetValue(BuildCursorKey(normArticle, connId), out UserCursorDto? cursor) && cursor != null)
            {
                result.Add(cursor);
            }
            else
            {
                connSet.TryRemove(connId, out _);
            }
        }

        return result;
    }

    public void SetSpotlightState(string roomCode, SpotlightStateDto state)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            return;
        }

        var key = BuildSpotlightKey(roomCode);
        _cache.Set(key, state, new MemoryCacheEntryOptions
        {
            SlidingExpiration = SpotlightSlidingTtl
        });
    }

    public SpotlightStateDto? GetSpotlightState(string roomCode)
    {
        if (string.IsNullOrWhiteSpace(roomCode))
        {
            return null;
        }

        return _cache.TryGetValue(BuildSpotlightKey(roomCode), out SpotlightStateDto? state) ? state : null;
    }

    public void AppendCrdtUpdate(string articleId, byte[] update)
    {
        if (string.IsNullOrWhiteSpace(articleId) || update == null || update.Length == 0)
        {
            return;
        }

        var key = BuildCrdtKey(articleId);
        var buffer = _cache.GetOrCreate(key, entry =>
        {
            entry.SlidingExpiration = CrdtBufferSlidingTtl;
            return new CrdtDeltaBuffer();
        })!;

        lock (buffer.SyncRoot)
        {
            if (buffer.Updates.Count >= MaxBufferedUpdatesPerArticle)
            {
                buffer.Updates.RemoveAt(0);
            }

            // Copy defensively so caller array mutations never corrupt RAM buffer
            var copy = new byte[update.Length];
            Buffer.BlockCopy(update, 0, copy, 0, update.Length);
            buffer.Updates.Add(copy);
        }
    }

    public IReadOnlyList<byte[]> GetCrdtUpdates(string articleId)
    {
        if (string.IsNullOrWhiteSpace(articleId))
        {
            return Array.Empty<byte[]>();
        }

        var key = BuildCrdtKey(articleId);
        if (!_cache.TryGetValue(key, out CrdtDeltaBuffer? buffer) || buffer == null)
        {
            return Array.Empty<byte[]>();
        }

        lock (buffer.SyncRoot)
        {
            return buffer.Updates.ToList();
        }
    }

    private void UntrackKey(string articleId, string connectionId)
    {
        if (_articleConnections.TryGetValue(articleId, out var connSet))
        {
            connSet.TryRemove(connectionId, out _);
        }

        if (_connectionArticles.TryGetValue(connectionId, out var articleSet))
        {
            articleSet.TryRemove(articleId, out _);
        }
    }

    private static string BuildCursorKey(string articleId, string connectionId) =>
        $"presence:article:{articleId}:conn:{connectionId}";

    private static string BuildSpotlightKey(string roomCode) =>
        $"spotlight:room:{roomCode.Trim().ToUpperInvariant()}";

    private static string BuildCrdtKey(string articleId) =>
        $"crdt:article:{articleId.Trim()}";

    private sealed class CrdtDeltaBuffer
    {
        public object SyncRoot { get; } = new();
        public List<byte[]> Updates { get; } = new();
    }
}
