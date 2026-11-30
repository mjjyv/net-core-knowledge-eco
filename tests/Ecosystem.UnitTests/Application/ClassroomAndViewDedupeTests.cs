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
    public async Task JoinSessionAsync_EnforcesPasscode_AndRejectsExpiredRoom()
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
            RoomPasscode = "PASS99",
            Status = SessionStatus.Active,
            ExpiresAtUtc = DateTime.UtcNow.AddMinutes(30),
            LastActivityAtUtc = DateTime.UtcNow
        };

        mockSessionRepo.Setup(r => r.GetByRoomCodeAsync("ROOM99", false, It.IsAny<CancellationToken>()))
            .ReturnsAsync(session);
        mockSessionRepo.Setup(r => r.GetParticipantAsync(session.Id, learnerId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((SessionParticipant?)null);
        mockUserRepo.Setup(r => r.GetByIdAsync(learnerId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = learnerId, Username = "learner1", Role = UserRole.Audience });

        var service = new ClassroomSessionService(mockUow.Object);

        // Wrong passcode -> UnauthorizedAccessException
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            service.JoinSessionAsync("ROOM99", learnerId, UserRole.Audience, "WRONG"));

        // Correct passcode -> Succeeds
        var joined = await service.JoinSessionAsync("ROOM99", learnerId, UserRole.Audience, "PASS99");
        Assert.NotNull(joined);
        Assert.Equal(learnerId, joined.UserId);

        // Expired room -> InvalidOperationException and auto-closed
        session.ExpiresAtUtc = DateTime.UtcNow.AddMinutes(-1);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.JoinSessionAsync("ROOM99", learnerId, UserRole.Audience, "PASS99"));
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
