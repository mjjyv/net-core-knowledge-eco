using System.Security.Claims;
using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Common;
using Ecosystem.Domain.Exceptions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ecosystem.WebAPI.Controllers;

/// <summary>
/// Quản lý hàng đợi nạp nội dung bất đồng bộ (Channel&lt;T&gt; + BackgroundService) cho Web Portal (Phase 17B - UC-WEB-13).
/// </summary>
[ApiController]
[Route("api/v1/[controller]")]
[Produces("application/json")]
public class IngestionController : ControllerBase
{
    private readonly IYouTubeIngestionQueue _queue;
    private readonly IIngestionTaskStore _taskStore;
    private readonly ITaxonomyService _taxonomyService;

    public IngestionController(
        IYouTubeIngestionQueue queue,
        IIngestionTaskStore taskStore,
        ITaxonomyService taxonomyService)
    {
        _queue = queue;
        _taskStore = taskStore;
        _taxonomyService = taxonomyService;
    }

    /// <summary>
    /// Đẩy yêu cầu trích xuất phụ đề video YouTube vào hàng đợi nền Channel&lt;T&gt; và trả ngay HTTP 202 Accepted.
    /// </summary>
    /// <param name="dto">Thông tin URL YouTube, chuyên mục đích (CategoryId) và cấu hình định dạng Markdown.</param>
    /// <param name="cancellationToken">Token hủy bất đồng bộ.</param>
    /// <returns>Thông tin tác vụ đã được xếp hàng kèm StatusUrl để polling.</returns>
    /// <response code="202">Tác vụ đã được đưa vào hàng đợi xử lý nền.</response>
    /// <response code="400">URL YouTube không hợp lệ hoặc CategoryId không tồn tại.</response>
    /// <response code="401">Chưa đăng nhập.</response>
    /// <response code="403">Tài khoản không thuộc vai trò Host hoặc Presenter.</response>
    [HttpPost("youtube")]
    [Authorize(Policy = AuthConstants.Policies.RequireContentCreator)]
    [ProducesResponseType(typeof(ApiResponse<YouTubeIngestionAcceptedDto>), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ApiResponse<YouTubeIngestionAcceptedDto>>> EnqueueYouTube(
        [FromBody] YouTubeIngestionRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!YouTubeTranscriptFormatter.TryExtractVideoId(dto.VideoUrl, out var videoId))
        {
            return BadRequest(CreateProblemDetails(
                StatusCodes.Status400BadRequest,
                "Đường dẫn YouTube không hợp lệ",
                $"Không thể trích xuất Video ID hợp lệ từ '{dto.VideoUrl}'. Hỗ trợ các dạng youtube.com/watch?v=..., youtu.be/..., shorts/ hoặc ID 11 ký tự."));
        }

        try
        {
            await _taxonomyService.GetCategoryByIdAsync(dto.CategoryId);
        }
        catch (Exception ex) when (ex is EntityNotFoundException or KeyNotFoundException)
        {
            return BadRequest(CreateProblemDetails(
                StatusCodes.Status400BadRequest,
                "Chuyên mục đích không tồn tại",
                ex.Message));
        }

        Guid? requestedByUserId = null;
        if (User?.Identity?.IsAuthenticated == true)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            if (Guid.TryParse(userIdClaim, out var parsedUserId) && parsedUserId != Guid.Empty)
            {
                requestedByUserId = parsedUserId;
            }
        }

        var taskId = Guid.NewGuid();
        var job = new YouTubeIngestionJob
        {
            TaskId = taskId,
            VideoId = videoId,
            SourceUrl = dto.VideoUrl.Trim(),
            CategoryId = dto.CategoryId,
            RequestedByUserId = requestedByUserId,
            CustomTitle = dto.Title,
            CustomSummary = dto.Summary,
            LanguageCode = string.IsNullOrWhiteSpace(dto.LanguageCode) ? "vi" : dto.LanguageCode.Trim(),
            Status = dto.Status,
            TimestampIntervalSeconds = dto.TimestampIntervalSeconds,
            Tags = dto.Tags ?? new List<string>(),
            RawSubtitleContent = dto.RawSubtitleContent
        };

        var taskStatus = _taskStore.CreateQueued(job);
        await _queue.EnqueueAsync(job, cancellationToken);

        var statusUrl = Url?.Action(nameof(GetTaskStatus), values: new { taskId }) ?? $"/api/v1/ingestion/tasks/{taskId}";
        var acceptedDto = new YouTubeIngestionAcceptedDto
        {
            TaskId = taskId,
            VideoId = videoId,
            Status = taskStatus.Status,
            StatusUrl = statusUrl,
            EnqueuedAtUtc = taskStatus.CreatedAtUtc
        };

        return AcceptedAtAction(
            nameof(GetTaskStatus),
            new { taskId },
            ApiResponse<YouTubeIngestionAcceptedDto>.Ok(acceptedDto, "Đã tiếp nhận yêu cầu trích xuất phụ đề YouTube vào hàng đợi nền."));
    }

    /// <summary>
    /// Tra cứu trạng thái xử lý của một tác vụ nạp nội dung nền theo TaskId (Queued -> Processing -> Completed/Failed).
    /// </summary>
    /// <param name="taskId">Mã định danh tác vụ trả về từ endpoint POST /youtube.</param>
    /// <returns>Trạng thái hiện tại của tác vụ.</returns>
    /// <response code="200">Lấy trạng thái tác vụ thành công.</response>
    /// <response code="401">Chưa đăng nhập.</response>
    /// <response code="403">Tài khoản không thuộc vai trò Host hoặc Presenter.</response>
    /// <response code="404">Không tìm thấy tác vụ với TaskId tương ứng (hoặc đã hết hạn lưu trữ 24 giờ).</response>
    [HttpGet("tasks/{taskId:guid}")]
    [Authorize(Policy = AuthConstants.Policies.RequireContentCreator)]
    [ProducesResponseType(typeof(ApiResponse<YouTubeIngestionTaskStatusDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public ActionResult<ApiResponse<YouTubeIngestionTaskStatusDto>> GetTaskStatus([FromRoute] Guid taskId)
    {
        var status = _taskStore.GetStatus(taskId);
        if (status == null)
        {
            return NotFound(CreateProblemDetails(
                StatusCodes.Status404NotFound,
                "Không tìm thấy tác vụ nạp nội dung",
                $"Không tìm thấy tác vụ với TaskId '{taskId}' hoặc tác vụ đã hết hạn lưu trữ."));
        }

        return Ok(ApiResponse<YouTubeIngestionTaskStatusDto>.Ok(status, "Lấy trạng thái tác vụ thành công."));
    }

    private ProblemDetails CreateProblemDetails(int statusCode, string title, string detail)
    {
        return new ProblemDetails
        {
            Type = $"https://httpstatuses.com/{statusCode}",
            Title = title,
            Status = statusCode,
            Detail = detail,
            Instance = HttpContext?.Request?.Path ?? "/api/v1/ingestion"
        };
    }
}
