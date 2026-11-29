using System.ComponentModel.DataAnnotations;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Application.DTOs;

/// <summary>
/// Trạng thái xử lý của một tác vụ nạp phụ đề YouTube chạy nền qua System.Threading.Channels.
/// </summary>
public enum IngestionTaskState
{
    Queued = 0,
    Processing = 1,
    Completed = 2,
    Failed = 3
}

/// <summary>
/// DTO tiếp nhận yêu cầu trích xuất phụ đề video YouTube thành bài viết Markdown (Phase 17B - UC-WEB-13).
/// </summary>
public class YouTubeIngestionRequestDto
{
    /// <summary>
    /// Đường dẫn YouTube (watch?v=, youtu.be/, shorts/, embed/) hoặc mã Video ID 11 ký tự.
    /// </summary>
    [Required(ErrorMessage = "Đường dẫn hoặc mã video YouTube là bắt buộc.")]
    [StringLength(500, MinimumLength = 11, ErrorMessage = "Đường dẫn video YouTube phải có độ dài từ 11 đến 500 ký tự.")]
    public string VideoUrl { get; set; } = string.Empty;

    /// <summary>
    /// Mã chuyên mục cấp 3 (Category) đích để lưu bài viết sau khi trích xuất.
    /// </summary>
    [Required(ErrorMessage = "Mã chuyên mục đích (CategoryId) là bắt buộc.")]
    public Guid CategoryId { get; set; }

    /// <summary>
    /// Tiêu đề tùy chỉnh cho bài viết (nếu để trống sẽ tự lấy tiêu đề video hoặc tiêu đề mặc định).
    /// </summary>
    [StringLength(250, ErrorMessage = "Tiêu đề bài viết không được vượt quá 250 ký tự.")]
    public string? Title { get; set; }

    /// <summary>
    /// Tóm tắt tùy chỉnh cho bài viết.
    /// </summary>
    [StringLength(1000, ErrorMessage = "Tóm tắt không được vượt quá 1000 ký tự.")]
    public string? Summary { get; set; }

    /// <summary>
    /// Mã ngôn ngữ phụ đề ưu tiên (ví dụ: vi, en). Mặc định: vi.
    /// </summary>
    [StringLength(16, ErrorMessage = "Mã ngôn ngữ không được vượt quá 16 ký tự.")]
    public string LanguageCode { get; set; } = "vi";

    /// <summary>
    /// Trạng thái xuất bản sau khi tạo bài viết (mặc định Draft để tác giả rà soát).
    /// </summary>
    public ArticleStatus Status { get; set; } = ArticleStatus.Draft;

    /// <summary>
    /// Khoảng gom đoạn phụ đề theo giây để chèn mốc thời gian [mm:ss] (mặc định 60 giây).
    /// </summary>
    [Range(15, 600, ErrorMessage = "Khoảng gom đoạn timestamp phải nằm trong khoảng 15 đến 600 giây.")]
    public int TimestampIntervalSeconds { get; set; } = 60;

    /// <summary>
    /// Danh sách thẻ từ khóa (tags) gắn vào bài viết kết quả.
    /// </summary>
    public List<string> Tags { get; set; } = new();

    /// <summary>
    /// Tùy chọn nội dung phụ đề thô (timedtext XML, SRT/VTT hoặc văn bản thuần) khi video tắt public captions.
    /// </summary>
    [StringLength(200_000, ErrorMessage = "Nội dung phụ đề thủ công vượt quá giới hạn 200.000 ký tự.")]
    public string? RawSubtitleContent { get; set; }
}

/// <summary>
/// Phản hồi 202 Accepted khi tác vụ YouTube Ingestion đã được đưa vào hàng đợi Channel&lt;T&gt;.
/// </summary>
public class YouTubeIngestionAcceptedDto
{
    public Guid TaskId { get; set; }
    public string VideoId { get; set; } = string.Empty;
    public IngestionTaskState Status { get; set; } = IngestionTaskState.Queued;
    public string StatusUrl { get; set; } = string.Empty;
    public DateTime EnqueuedAtUtc { get; set; }
}

/// <summary>
/// Trạng thái chi tiết của tác vụ nạp phụ đề YouTube để Web Portal polling.
/// </summary>
public class YouTubeIngestionTaskStatusDto
{
    public Guid TaskId { get; set; }
    public string VideoId { get; set; } = string.Empty;
    public string SourceUrl { get; set; } = string.Empty;
    public Guid CategoryId { get; set; }
    public IngestionTaskState Status { get; set; }
    public Guid? ArticleId { get; set; }
    public string? ArticleSlug { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
}

/// <summary>
/// Gói công việc nội bộ truyền qua System.Threading.Channels cho YouTubeIngestionWorker.
/// </summary>
public sealed record YouTubeIngestionJob
{
    public required Guid TaskId { get; init; }
    public required string VideoId { get; init; }
    public required string SourceUrl { get; init; }
    public required Guid CategoryId { get; init; }
    public Guid? RequestedByUserId { get; init; }
    public string? CustomTitle { get; init; }
    public string? CustomSummary { get; init; }
    public string LanguageCode { get; init; } = "vi";
    public ArticleStatus Status { get; init; } = ArticleStatus.Draft;
    public int TimestampIntervalSeconds { get; init; } = 60;
    public IReadOnlyList<string> Tags { get; init; } = Array.Empty<string>();
    public string? RawSubtitleContent { get; init; }
}

/// <summary>
/// Một dòng phụ đề kèm mốc thời gian bắt đầu và thời lượng.
/// </summary>
public sealed record YouTubeTranscriptCueDto(
    double StartSeconds,
    double DurationSeconds,
    string Text);

/// <summary>
/// Kết quả trích xuất phụ đề chuẩn hóa từ YouTube (hoặc provider giả lập trong kiểm thử).
/// </summary>
public sealed class YouTubeTranscriptResultDto
{
    public string VideoId { get; set; } = string.Empty;
    public string VideoTitle { get; set; } = string.Empty;
    public string LanguageCode { get; set; } = "vi";
    public IReadOnlyList<YouTubeTranscriptCueDto> Cues { get; set; } = Array.Empty<YouTubeTranscriptCueDto>();
}
