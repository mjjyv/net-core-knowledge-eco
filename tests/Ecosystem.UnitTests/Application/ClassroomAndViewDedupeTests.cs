using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Application.Services;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Ecosystem.Domain.Interfaces;
using Ecosystem.WebAPI.Controllers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Moq;

namespace Ecosystem.UnitTests.Application;

public class ClassroomAndViewDedupeTests
{
    [Theory]
    [InlineData("http://127.0.0.1:3195/articles/kien-truc-signalr-hub", "kien-truc-signalr-hub")]
    [InlineData("/articles/clean-architecture-net8?ref=home", "clean-architecture-net8")]
    [InlineData("plain-slug-only", "plain-slug-only")]
    public void ExtractSlugFromArticleInput_ParsesUrlsAndSlugs(string input, string expected)
    {
        Assert.Equal(expected, ClassroomSessionService.ExtractSlugFromArticleInput(input));
    }

    [Fact]
    public async Task JoinSessionAsync_CreatesPendingRequest_HostApproves_AndRejectsExpiredRoom()
    {
        var mockUow = new Mock<IUnitOfWork>();
        var mockSessionRepo = new Mock<IClassroomSessionRepository>();
        var mockUserRepo = new Mock<IUserRepository>();
        mockUow.Setup(u => u.ClassroomSessions).Returns(mockSessionRepo.Object);
        mockUow.Setup(u => u.Users).Returns(mockUserRepo.Object);
        mockUow.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var hostId = Guid.NewGuid();
        var learnerId = Guid.NewGuid();
        var session = new ClassroomSession
        {
            Id = Guid.NewGuid(),
            HostId = hostId,
            RoomCode = "ROOM99",
            RoomPasscode = null,
            Status = SessionStatus.Active,
            ExpiresAtUtc = DateTime.UtcNow.AddMinutes(30),
            LastActivityAtUtc = DateTime.UtcNow
        };

        SessionParticipant? savedParticipant = null;
        mockSessionRepo.Setup(r => r.GetByRoomCodeAsync("ROOM99", false, It.IsAny<CancellationToken>()))
            .ReturnsAsync(session);
        mockSessionRepo.Setup(r => r.GetParticipantAsync(session.Id, learnerId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => savedParticipant);
        mockSessionRepo.Setup(r => r.AddParticipantAsync(It.IsAny<SessionParticipant>(), It.IsAny<CancellationToken>()))
            .Callback<SessionParticipant, CancellationToken>((p, _) => savedParticipant = p)
            .Returns(Task.CompletedTask);
        mockUserRepo.Setup(r => r.GetByIdAsync(learnerId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = learnerId, Username = "learner1", Role = UserRole.Audience });

        var service = new ClassroomSessionService(mockUow.Object);

        // 1. New learner joins without passcode -> Pending host approval
        var pending = await service.JoinSessionAsync("ROOM99", learnerId, UserRole.Audience);
        Assert.NotNull(pending);
        Assert.Equal(learnerId, pending.UserId);
        Assert.Equal(ParticipantAdmissionStatus.Pending, pending.AdmissionStatus);
        Assert.False(pending.CanInteract);

        // 2. Host approves learner -> Approved
        var approved = await service.RespondAdmissionAsync(
            "ROOM99",
            hostId,
            isHostRole: false,
            new RespondAdmissionDto { UserId = learnerId, Approve = true });
        Assert.NotNull(approved);
        Assert.Equal(ParticipantAdmissionStatus.Approved, approved.AdmissionStatus);

        // 3. Expired room -> InvalidOperationException and auto-closed
        session.ExpiresAtUtc = DateTime.UtcNow.AddMinutes(-1);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.JoinSessionAsync("ROOM99", learnerId, UserRole.Audience));
        Assert.Equal(SessionStatus.Completed, session.Status);
    }

    [Fact]
    public async Task ArticlesController_GetBySlug_DeduplicatesViewIncrementWithinWindow()
    {
        var mockArticleService = new Mock<IArticleService>();
        mockArticleService
            .Setup(s => s.GetBySlugAsync("demo-slug", It.IsAny<bool>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ArticleDetailResponseDto { Id = Guid.NewGuid(), Slug = "demo-slug", Title = "Demo" });

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var controller = new ArticlesController(mockArticleService.Object, null, cache)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext()
            }
        };
        controller.HttpContext.Request.Headers["User-Agent"] = "TestBrowser/1.0";

        // First call -> incrementView: true
        await controller.GetBySlug("demo-slug", trackView: true);
        // Immediate reload -> incrementView: false
        await controller.GetBySlug("demo-slug", trackView: true);

        mockArticleService.Verify(
            s => s.GetBySlugAsync("demo-slug", true, It.IsAny<CancellationToken>()),
            Times.Once);
        mockArticleService.Verify(
            s => s.GetBySlugAsync("demo-slug", false, It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
