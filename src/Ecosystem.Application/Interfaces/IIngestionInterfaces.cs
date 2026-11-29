using Ecosystem.Application.DTOs;

namespace Ecosystem.Application.Interfaces;

/// <summary>
/// Hợp đồng trích xuất phụ đề từ video YouTube (tách biệt HTTP khỏi logic Worker để dễ test/thay thế).
/// </summary>
public interface IYouTubeTranscriptProvider
{
    Task<YouTubeTranscriptResultDto> FetchTranscriptAsync(
        string videoId,
        string preferredLanguage = "vi",
        CancellationToken cancellationToken = default);
}

/// <summary>
/// Hàng đợi bất đồng bộ dựa trên System.Threading.Channels cho tác vụ nạp nội dung chạy nền.
/// </summary>
public interface IYouTubeIngestionQueue
{
    ValueTask EnqueueAsync(YouTubeIngestionJob job, CancellationToken cancellationToken = default);
    IAsyncEnumerable<YouTubeIngestionJob> ReadAllAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// Kho lưu trữ trạng thái tạm thời trong bộ nhớ (IMemoryCache) cho tiến trình tác vụ nạp YouTube.
/// </summary>
public interface IIngestionTaskStore
{
    YouTubeIngestionTaskStatusDto CreateQueued(YouTubeIngestionJob job);
    void MarkProcessing(Guid taskId);
    void MarkCompleted(Guid taskId, Guid articleId, string articleSlug);
    void MarkFailed(Guid taskId, string errorMessage);
    YouTubeIngestionTaskStatusDto? GetStatus(Guid taskId);
}
