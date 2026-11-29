using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;

namespace Ecosystem.WebAPI.Services;

/// <summary>
/// BackgroundService tiêu thụ Channel&lt;YouTubeIngestionJob&gt; để trích xuất phụ đề YouTube,
/// chuẩn hóa Markdown có mốc thời gian và lưu thành Article trong hệ sinh thái (Phase 17B - UC-WEB-13).
/// </summary>
public sealed class YouTubeIngestionWorker : BackgroundService
{
    private readonly IYouTubeIngestionQueue _queue;
    private readonly IIngestionTaskStore _taskStore;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<YouTubeIngestionWorker> _logger;

    public YouTubeIngestionWorker(
        IYouTubeIngestionQueue queue,
        IIngestionTaskStore taskStore,
        IServiceScopeFactory scopeFactory,
        ILogger<YouTubeIngestionWorker> logger)
    {
        _queue = queue;
        _taskStore = taskStore;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("YouTubeIngestionWorker đã khởi động và sẵn sàng xử lý hàng đợi Channel<T>.");

        await foreach (var job in _queue.ReadAllAsync(stoppingToken))
        {
            _taskStore.MarkProcessing(job.TaskId);

            try
            {
                using var scope = _scopeFactory.CreateScope();
                var transcriptProvider = scope.ServiceProvider.GetRequiredService<IYouTubeTranscriptProvider>();
                var articleService = scope.ServiceProvider.GetRequiredService<IArticleService>();

                YouTubeTranscriptResultDto transcript;
                if (!string.IsNullOrWhiteSpace(job.RawSubtitleContent))
                {
                    var manualCues = YouTubeTranscriptFormatter.ParseRawTranscriptContent(job.RawSubtitleContent);
                    if (manualCues.Count == 0)
                    {
                        throw new InvalidOperationException("Nội dung phụ đề thủ công (RawSubtitleContent) không có dòng thoại hợp lệ.");
                    }

                    transcript = new YouTubeTranscriptResultDto
                    {
                        VideoId = job.VideoId,
                        VideoTitle = job.CustomTitle ?? $"Ghi chú bài giảng YouTube ({job.VideoId})",
                        LanguageCode = job.LanguageCode,
                        Cues = manualCues
                    };
                }
                else
                {
                    transcript = await transcriptProvider.FetchTranscriptAsync(
                        job.VideoId,
                        job.LanguageCode,
                        stoppingToken);
                }

                var (title, summary, markdown) = YouTubeTranscriptFormatter.FormatAsMarkdown(
                    transcript,
                    job.CustomTitle,
                    job.CustomSummary,
                    job.TimestampIntervalSeconds);

                var baseSlug = SlugHelper.GenerateSlug(title);
                if (string.IsNullOrWhiteSpace(baseSlug))
                {
                    baseSlug = $"youtube-{job.VideoId.ToLowerInvariant()}";
                }

                var uniqueSlug = await articleService.SlugExistsAsync(baseSlug, null, stoppingToken)
                    ? $"{baseSlug}-{job.TaskId.ToString("N")[..6]}"
                    : baseSlug;

                var createDto = new ArticleCreateDto
                {
                    CategoryId = job.CategoryId,
                    AuthorId = job.RequestedByUserId,
                    Title = title,
                    Slug = uniqueSlug,
                    Summary = summary,
                    MarkdownContent = markdown,
                    Status = job.Status,
                    Tags = job.Tags.ToList()
                };

                var createdArticle = await articleService.CreateAsync(createDto, stoppingToken);
                _taskStore.MarkCompleted(job.TaskId, createdArticle.Id, createdArticle.Slug);

                _logger.LogInformation(
                    "Hoàn tất YouTube Ingestion Task {TaskId} (VideoId={VideoId}) -> Article {ArticleId} ({Slug}).",
                    job.TaskId,
                    job.VideoId,
                    createdArticle.Id,
                    createdArticle.Slug);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Thất bại khi xử lý YouTube Ingestion Task {TaskId} (VideoId={VideoId}).",
                    job.TaskId,
                    job.VideoId);

                _taskStore.MarkFailed(job.TaskId, ex.Message);
            }
        }
    }
}
