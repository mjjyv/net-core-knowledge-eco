using System.Security.Claims;
using Ecosystem.Application.Common;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Common;
using Ecosystem.Domain.Enums;
using Ecosystem.WebAPI.Hubs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace Ecosystem.WebAPI.Controllers;

/// <summary>
/// Quản lý RESTful Phiên Lớp Học Trực Tuyến, trạng thái Spotlight Mode và danh sách người tham gia (Phase 16).
/// </summary>
[ApiController]
[Route("api/v1/sessions")]
[Produces("application/json")]
public class SessionsController : ControllerBase
{
    private readonly IClassroomSessionService _sessionService;
    private readonly IHubContext<ClassroomHub>? _classroomHubContext;

    public SessionsController(
        IClassroomSessionService sessionService,
        IHubContext<ClassroomHub>? classroomHubContext = null)
    {
        _sessionService = sessionService;
        _classroomHubContext = classroomHubContext;
    }

    /// <summary>
    /// Lấy danh sách các phiên lớp học (tùy chọn lọc các phiên đang hoạt động).
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<ClassroomSessionResponseDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ClassroomSessionResponseDto>>>> GetAll(
        [FromQuery] bool activeOnly = false,
        CancellationToken cancellationToken = default)
    {
        var sessions = await _sessionService.GetSessionsAsync(activeOnly, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<ClassroomSessionResponseDto>>.Ok(
            sessions,
            "Lấy danh sách phiên lớp học thành công."));
    }

    /// <summary>
    /// Lấy thông tin chi tiết một phiên lớp học theo RoomCode kèm danh sách người tham gia.
    /// </summary>
    [HttpGet("{roomCode}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<ClassroomSessionDetailResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<ClassroomSessionDetailResponseDto>>> GetByRoomCode(
        [FromRoute] string roomCode,
        CancellationToken cancellationToken = default)
    {
        var requesterId = GetCurrentUserId();
        var isAdmin = User?.IsInRole(AuthConstants.Roles.Host) == true;
        var session = await _sessionService.GetByRoomCodeAsync(
            roomCode,
            requesterId == Guid.Empty ? null : requesterId,
            isAdmin,
            cancellationToken);
        if (session == null)
        {
            return NotFound(CreateProblemDetails(
                StatusCodes.Status404NotFound,
                "Không tìm thấy phiên lớp học",
                $"Không tìm thấy phòng học với mã '{roomCode}'."));
        }

        return Ok(ApiResponse<ClassroomSessionDetailResponseDto>.Ok(session, "Lấy chi tiết phiên lớp học thành công."));
    }

    /// <summary>
    /// Tạo mới một phiên lớp học trực tuyến (mọi người dùng đã đăng nhập đều có thể mở phòng học).
    /// </summary>
    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ClassroomSessionDetailResponseDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ApiResponse<ClassroomSessionDetailResponseDto>>> Create(
        [FromBody] ClassroomSessionCreateDto dto,
        CancellationToken cancellationToken = default)
    {
        var userId = GetCurrentUserId();
        try
        {
            var created = await _sessionService.CreateAsync(userId, dto, cancellationToken);
            return CreatedAtAction(
                nameof(GetByRoomCode),
                new { roomCode = created.RoomCode },
                ApiResponse<ClassroomSessionDetailResponseDto>.Ok(created, "Tạo phiên lớp học thành công."));
        }
        catch (KeyNotFoundException ex)
        {
            return BadRequest(CreateProblemDetails(StatusCodes.Status400BadRequest, "Tham chiếu bài viết không hợp lệ", ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(CreateProblemDetails(StatusCodes.Status409Conflict, "Trùng mã phòng học", ex.Message));
        }
    }

    /// <summary>
    /// Tham gia phiên lớp học (Chủ phòng/Admin vào thẳng với trạng thái Approved; học viên mới tạo yêu cầu Pending chờ chủ phòng xác nhận).
    /// </summary>
    [HttpPost("{roomCode}/join")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<SessionParticipantResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ApiResponse<SessionParticipantResponseDto>>> Join(
        [FromRoute] string roomCode,
        [FromBody] JoinClassroomRequestDto? dto = null,
        CancellationToken cancellationToken = default)
    {
        var userId = GetCurrentUserId();
        var role = GetCurrentUserRole();
        try
        {
            var participant = await _sessionService.JoinSessionAsync(roomCode, userId, role, dto?.Passcode, cancellationToken);
            if (participant == null)
            {
                return NotFound(CreateProblemDetails(
                    StatusCodes.Status404NotFound,
                    "Không tìm thấy phiên lớp học",
                    $"Không tìm thấy phòng học '{roomCode}' để tham gia."));
            }

            var message = participant.AdmissionStatus == ParticipantAdmissionStatus.Approved
                ? "Tham gia phiên lớp học thành công."
                : "Đã gửi yêu cầu vào phòng học. Vui lòng chờ chủ phòng xác nhận.";

            return Ok(ApiResponse<SessionParticipantResponseDto>.Ok(participant, message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(CreateProblemDetails(StatusCodes.Status409Conflict, "Phòng học đã đóng", ex.Message));
        }
    }

    /// <summary>
    /// Chủ phòng duyệt hoặc từ chối yêu cầu xin vào phòng học của thành viên đang chờ.
    /// </summary>
    [HttpPost("{roomCode}/participants/admission")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<SessionParticipantResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<SessionParticipantResponseDto>>> RespondAdmission(
        [FromRoute] string roomCode,
        [FromBody] RespondAdmissionDto dto,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _sessionService.RespondAdmissionAsync(
                roomCode,
                GetCurrentUserId(),
                User.IsInRole(AuthConstants.Roles.Host),
                dto,
                cancellationToken);

            if (result == null)
            {
                return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy phòng học", $"Không tìm thấy phòng học '{roomCode}'."));
            }

            if (_classroomHubContext != null)
            {
                var normalizedRoom = roomCode.Trim().ToUpperInvariant();
                var payload = new JoinApprovalUpdatedDto
                {
                    RoomCode = normalizedRoom,
                    UserId = dto.UserId.ToString(),
                    Approved = dto.Approve,
                    DecidedBy = User.Identity?.Name ?? string.Empty,
                    DecidedAtUtc = DateTime.UtcNow
                };
                await _classroomHubContext.Clients
                    .Group(ClassroomHub.GetWaitingGroup(normalizedRoom))
                    .SendAsync("JoinApprovalUpdated", payload, cancellationToken);
                await _classroomHubContext.Clients
                    .Group(ClassroomHub.GetRoomGroup(normalizedRoom))
                    .SendAsync("JoinApprovalUpdated", payload, cancellationToken);
            }

            var msg = dto.Approve
                ? "Đã chấp nhận thành viên vào phòng học."
                : "Đã từ chối yêu cầu vào phòng học.";
            return Ok(ApiResponse<SessionParticipantResponseDto>.Ok(result, msg));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, CreateProblemDetails(StatusCodes.Status403Forbidden, "Không có quyền xét duyệt", ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy yêu cầu tham gia", ex.Message));
        }
    }

    /// <summary>
    /// Thêm một bài viết mới (theo URL/slug hoặc ID) vào danh sách học của phòng đang diễn ra.
    /// </summary>
    [HttpPost("{roomCode}/articles")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ClassroomSessionDetailResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ApiResponse<ClassroomSessionDetailResponseDto>>> AddArticle(
        [FromRoute] string roomCode,
        [FromBody] AddClassroomArticleDto dto,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var updated = await _sessionService.AddArticleAsync(
                roomCode,
                GetCurrentUserId(),
                User.IsInRole(AuthConstants.Roles.Host),
                dto,
                cancellationToken);

            if (updated == null)
            {
                return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy phòng học", $"Không tìm thấy phòng học '{roomCode}'."));
            }

            if (_classroomHubContext != null)
            {
                var normalizedRoom = updated.RoomCode.Trim().ToUpperInvariant();
                await _classroomHubContext.Clients
                    .Group(ClassroomHub.GetRoomGroup(normalizedRoom))
                    .SendAsync("PlaylistUpdated", new PlaylistUpdatedDto
                    {
                        RoomCode = normalizedRoom,
                        UpdatedBy = User.Identity?.Name ?? string.Empty,
                        UpdatedAtUtc = DateTime.UtcNow
                    }, cancellationToken);
            }

            return Ok(ApiResponse<ClassroomSessionDetailResponseDto>.Ok(updated, "Đã thêm bài viết vào danh sách phòng học."));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, CreateProblemDetails(StatusCodes.Status403Forbidden, "Không có quyền thêm bài viết", ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return BadRequest(CreateProblemDetails(StatusCodes.Status400BadRequest, "Không tìm thấy bài viết", ex.Message));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(CreateProblemDetails(StatusCodes.Status400BadRequest, "Thiếu thông tin bài viết", ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(CreateProblemDetails(StatusCodes.Status409Conflict, "Phòng học đã đóng", ex.Message));
        }
    }

    /// <summary>
    /// Chuyển bài viết đang trình chiếu chính thức trong phòng học (chủ phòng hoặc Admin).
    /// </summary>
    [HttpPut("{roomCode}/articles/active")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ClassroomSessionDetailResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<ClassroomSessionDetailResponseDto>>> SetActiveArticle(
        [FromRoute] string roomCode,
        [FromBody] SetActiveClassroomArticleDto dto,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var updated = await _sessionService.SetActiveArticleAsync(
                roomCode,
                GetCurrentUserId(),
                User.IsInRole(AuthConstants.Roles.Host),
                dto.ArticleId,
                cancellationToken);

            if (updated == null)
            {
                return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy phòng học", $"Không tìm thấy phòng học '{roomCode}'."));
            }

            if (_classroomHubContext != null)
            {
                var normalizedRoom = updated.RoomCode.Trim().ToUpperInvariant();
                var activeMeta = updated.Articles.FirstOrDefault(a => a.Id == dto.ArticleId);
                await _classroomHubContext.Clients
                    .Group(ClassroomHub.GetRoomGroup(normalizedRoom))
                    .SendAsync("ActiveArticleChanged", new ActiveArticleChangedDto
                    {
                        RoomCode = normalizedRoom,
                        ArticleId = dto.ArticleId.ToString(),
                        ArticleTitle = activeMeta?.Title ?? string.Empty,
                        ArticleSlug = activeMeta?.Slug ?? string.Empty,
                        UpdatedBy = User.Identity?.Name ?? string.Empty,
                        UpdatedAtUtc = DateTime.UtcNow
                    }, cancellationToken);
            }

            return Ok(ApiResponse<ClassroomSessionDetailResponseDto>.Ok(updated, "Đã chuyển bài viết đang trình chiếu."));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, CreateProblemDetails(StatusCodes.Status403Forbidden, "Không có quyền điều phối", ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return BadRequest(CreateProblemDetails(StatusCodes.Status400BadRequest, "Không tìm thấy bài viết", ex.Message));
        }
    }

    /// <summary>
    /// Bật/tắt chế độ Spotlight Mode và cập nhật khối bài giảng đang trình chiếu (chỉ chủ phòng hoặc Admin).
    /// </summary>
    [HttpPut("{roomCode}/spotlight")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ClassroomSessionDetailResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<ClassroomSessionDetailResponseDto>>> UpdateSpotlight(
        [FromRoute] string roomCode,
        [FromBody] SpotlightUpdateDto dto,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var updated = await _sessionService.UpdateSpotlightAsync(
                roomCode,
                GetCurrentUserId(),
                User.IsInRole(AuthConstants.Roles.Host),
                dto,
                cancellationToken);

            if (updated == null)
            {
                return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy phòng học", $"Không tìm thấy phòng học '{roomCode}'."));
            }

            return Ok(ApiResponse<ClassroomSessionDetailResponseDto>.Ok(updated, "Cập nhật trạng thái Spotlight thành công."));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, CreateProblemDetails(StatusCodes.Status403Forbidden, "Không có quyền điều phối", ex.Message));
        }
    }

    /// <summary>
    /// Cấp hoặc thu hồi quyền tương tác tạm thời (mặc định 60s) cho một học viên trong phòng học.
    /// </summary>
    [HttpPost("{roomCode}/participants/interaction")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<SessionParticipantResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<SessionParticipantResponseDto>>> SetInteraction(
        [FromRoute] string roomCode,
        [FromBody] GrantInteractionDto dto,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _sessionService.SetParticipantInteractionAsync(
                roomCode,
                GetCurrentUserId(),
                User.IsInRole(AuthConstants.Roles.Host),
                dto,
                cancellationToken);

            if (result == null)
            {
                return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy phòng học", $"Không tìm thấy phòng học '{roomCode}'."));
            }

            return Ok(ApiResponse<SessionParticipantResponseDto>.Ok(result, "Cập nhật quyền tương tác học viên thành công."));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, CreateProblemDetails(StatusCodes.Status403Forbidden, "Không có quyền điều phối", ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy thành viên", ex.Message));
        }
    }

    /// <summary>
    /// Kết thúc phiên lớp học trực tuyến (chủ phòng hoặc Admin).
    /// </summary>
    [HttpPost("{roomCode}/end")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ClassroomSessionDetailResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<ClassroomSessionDetailResponseDto>>> EndSession(
        [FromRoute] string roomCode,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var ended = await _sessionService.EndSessionAsync(
                roomCode,
                GetCurrentUserId(),
                User.IsInRole(AuthConstants.Roles.Host),
                cancellationToken);

            if (ended == null)
            {
                return NotFound(CreateProblemDetails(StatusCodes.Status404NotFound, "Không tìm thấy phòng học", $"Không tìm thấy phòng học '{roomCode}'."));
            }

            return Ok(ApiResponse<ClassroomSessionDetailResponseDto>.Ok(ended, "Kết thúc phiên lớp học thành công."));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, CreateProblemDetails(StatusCodes.Status403Forbidden, "Không có quyền điều phối", ex.Message));
        }
    }

    private Guid GetCurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out var userId) ? userId : Guid.Empty;
    }

    private UserRole GetCurrentUserRole()
    {
        if (User.IsInRole(AuthConstants.Roles.Host))
        {
            return UserRole.Host;
        }
        if (User.IsInRole(AuthConstants.Roles.Presenter))
        {
            return UserRole.Presenter;
        }
        return UserRole.Audience;
    }

    private ProblemDetails CreateProblemDetails(int status, string title, string detail) => new()
    {
        Type = $"https://httpstatuses.com/{status}",
        Title = title,
        Status = status,
        Detail = detail,
        Instance = HttpContext.Request.Path
    };
}
