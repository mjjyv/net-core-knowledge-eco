using Ecosystem.Application.DTOs;

namespace Ecosystem.Application.Interfaces;

/// <summary>
/// Bộ nhớ đệm phù du trên RAM (IMemoryCache) phục vụ trạng thái hiện diện con trỏ (TTL 30s),
/// Spotlight phòng học và bộ đệm delta nhị phân CRDT Yjs (Phase 17A).
/// </summary>
public interface IRealtimePresenceCache
{
    void SetCursorPresence(string articleId, string connectionId, UserCursorDto cursor);
    void RemoveCursorPresence(string articleId, string connectionId);
    void RemoveConnectionFromAllArticles(string connectionId);
    IReadOnlyList<UserCursorDto> GetActiveCursors(string articleId);

    void SetSpotlightState(string roomCode, SpotlightStateDto state);
    SpotlightStateDto? GetSpotlightState(string roomCode);

    void AppendCrdtUpdate(string articleId, byte[] update);
    IReadOnlyList<byte[]> GetCrdtUpdates(string articleId);
}
