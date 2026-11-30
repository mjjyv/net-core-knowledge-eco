using AutoMapper;
using Ecosystem.Application.Interfaces;
using Ecosystem.Application.Mappings;
using Ecosystem.Application.Services;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Ecosystem.Domain.Interfaces;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace Ecosystem.UnitTests.Application;

public class UserServiceAdminTests
{
    private readonly Mock<IUnitOfWork> _mockUnitOfWork = new();
    private readonly Mock<IUserRepository> _mockUserRepo = new();
    private readonly Mock<IPasswordHasher> _mockHasher = new();
    private readonly IMapper _mapper;
    private readonly UserService _service;

    public UserServiceAdminTests()
    {
        var config = new MapperConfiguration(cfg => cfg.AddProfile<MappingProfile>(), NullLoggerFactory.Instance);
        _mapper = config.CreateMapper();
        _mockUnitOfWork.Setup(u => u.Users).Returns(_mockUserRepo.Object);
        _service = new UserService(_mockUnitOfWork.Object, _mockHasher.Object, _mapper);
    }

    [Fact]
    public async Task UpdateUserRoleAsync_UpdatesRoleAndSaves_WhenTargetIsOtherUser()
    {
        var actorId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var user = new User
        {
            Id = targetId,
            Username = "member1",
            FullName = "Member One",
            Email = "member1@example.com",
            Role = UserRole.Audience,
            IsActive = true
        };

        _mockUserRepo.Setup(r => r.GetByIdAsync(targetId, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _mockUnitOfWork.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var updated = await _service.UpdateUserRoleAsync(targetId, UserRole.Presenter, actorId);

        Assert.NotNull(updated);
        Assert.Equal("Presenter", updated.Role);
        _mockUserRepo.Verify(r => r.Update(user), Times.Once);
        _mockUnitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task UpdateUserRoleAsync_ThrowsInvalidOperationException_WhenHostDemotesSelf()
    {
        var actorId = Guid.NewGuid();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _service.UpdateUserRoleAsync(actorId, UserRole.Audience, actorId));
    }

    [Fact]
    public async Task UpdateUserStatusAsync_TogglesIsActive_AndBlocksSelfLock()
    {
        var actorId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var user = new User
        {
            Id = targetId,
            Username = "member2",
            Role = UserRole.Audience,
            IsActive = true
        };

        _mockUserRepo.Setup(r => r.GetByIdAsync(targetId, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _mockUnitOfWork.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var locked = await _service.UpdateUserStatusAsync(targetId, false, actorId);
        Assert.NotNull(locked);
        Assert.False(locked.IsActive);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _service.UpdateUserStatusAsync(actorId, false, actorId));
    }

    [Fact]
    public async Task DeleteUserAsync_SoftDeletesTarget_AndBlocksSelfDelete()
    {
        var actorId = Guid.NewGuid();
        var targetId = Guid.NewGuid();
        var user = new User { Id = targetId, Username = "member3", Role = UserRole.Audience };

        _mockUserRepo.Setup(r => r.GetByIdAsync(targetId, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _mockUnitOfWork.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var deleted = await _service.DeleteUserAsync(targetId, actorId);
        Assert.True(deleted);
        _mockUserRepo.Verify(r => r.SoftDelete(user), Times.Once);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _service.DeleteUserAsync(actorId, actorId));
    }
}
