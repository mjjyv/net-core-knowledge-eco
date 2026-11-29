using System.Threading.Channels;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Microsoft.Extensions.Caching.Memory;

namespace Ecosystem.Infrastructure.Services;

/// <summary>
/// Hàng đợi bất đồng bộ giới hạn dung lượng (Bounded Channel) phục vụ YouTube Ingestion chạy nền.
/// </summary>
public sealed class InMemoryYouTubeIngestionQueue : IYouTubeIngestionQueue
{
    private const int DefaultCapacity = 100;

    private readonly Channel<YouTubeIngestionJob> _channel = Channel.CreateBounded<YouTubeIngestionJob>(
        new BoundedChannelOptions(DefaultCapacity)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = true,
            SingleWriter = false
        });

    public ValueTask EnqueueAsync(YouTubeIngestionJob job, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(job);
        return _channel.Writer.WriteAsync(job, cancellationToken);
    }

    public IAsyncEnumerable<YouTubeIngestionJob> ReadAllAsync(CancellationToken cancellationToken = default)
    {
        return _channel.Reader.ReadAllAsync(cancellationToken);
    }
}

/// <summary>
/// Lưu trữ trạng thái tác vụ YouTube Ingestion trong IMemoryCache (TTL 24 giờ, thread-safe).
/// </summary>
public sealed class MemoryCacheIngestionTaskStore : IIngestionTaskStore
{
    private static readonly TimeSpan TaskRetention = TimeSpan.FromHours(24);
    private readonly IMemoryCache _cache;
    private readonly object _syncLock = new();

    public MemoryCacheIngestionTaskStore(IMemoryCache cache)
    {
        _cache = cache;
    }

    public YouTubeIngestionTaskStatusDto CreateQueued(YouTubeIngestionJob job)
    {
        ArgumentNullException.ThrowIfNull(job);

        var status = new YouTubeIngestionTaskStatusDto
        {
            TaskId = job.TaskId,
            VideoId = job.VideoId,
            SourceUrl = job.SourceUrl,
            CategoryId = job.CategoryId,
            Status = IngestionTaskState.Queued,
            CreatedAtUtc = DateTime.UtcNow
        };

        lock (_syncLock)
        {
            _cache.Set(GetCacheKey(job.TaskId), status, TaskRetention);
        }

        return Clone(status);
    }

    public void MarkProcessing(Guid taskId)
    {
        UpdateStatus(taskId, status =>
        {
            status.Status = IngestionTaskState.Processing;
            status.StartedAtUtc = DateTime.UtcNow;
        });
    }

    public void MarkCompleted(Guid taskId, Guid articleId, string articleSlug)
    {
        UpdateStatus(taskId, status =>
        {
            status.Status = IngestionTaskState.Completed;
            status.ArticleId = articleId;
            status.ArticleSlug = articleSlug;
            status.ErrorMessage = null;
            status.CompletedAtUtc = DateTime.UtcNow;
        });
    }

    public void MarkFailed(Guid taskId, string errorMessage)
    {
        UpdateStatus(taskId, status =>
        {
            status.Status = IngestionTaskState.Failed;
            status.ErrorMessage = errorMessage;
            status.CompletedAtUtc = DateTime.UtcNow;
        });
    }

    public YouTubeIngestionTaskStatusDto? GetStatus(Guid taskId)
    {
        lock (_syncLock)
        {
            return _cache.TryGetValue(GetCacheKey(taskId), out YouTubeIngestionTaskStatusDto? status) && status != null
                ? Clone(status)
                : null;
        }
    }

    private void UpdateStatus(Guid taskId, Action<YouTubeIngestionTaskStatusDto> mutate)
    {
        lock (_syncLock)
        {
            if (_cache.TryGetValue(GetCacheKey(taskId), out YouTubeIngestionTaskStatusDto? existing) && existing != null)
            {
                mutate(existing);
                _cache.Set(GetCacheKey(taskId), existing, TaskRetention);
            }
        }
    }

    private static string GetCacheKey(Guid taskId) => $"ingestion:task:{taskId:N}";

    private static YouTubeIngestionTaskStatusDto Clone(YouTubeIngestionTaskStatusDto source) => new()
    {
        TaskId = source.TaskId,
        VideoId = source.VideoId,
        SourceUrl = source.SourceUrl,
        CategoryId = source.CategoryId,
        Status = source.Status,
        ArticleId = source.ArticleId,
        ArticleSlug = source.ArticleSlug,
        ErrorMessage = source.ErrorMessage,
        CreatedAtUtc = source.CreatedAtUtc,
        StartedAtUtc = source.StartedAtUtc,
        CompletedAtUtc = source.CompletedAtUtc
    };
}
