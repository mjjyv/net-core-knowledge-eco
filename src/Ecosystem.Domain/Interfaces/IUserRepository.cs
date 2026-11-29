using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Domain.Interfaces;

public sealed record UserListFilter(
    string? Search, UserRole? Role, bool? IsActive, DateTime? CreatedFrom, DateTime? CreatedThrough);

/// <summary>
/// Repository chuyên biệt cho thực thể Người dùng (User).
/// </summary>
public interface IUserRepository : IRepository<User>
{
    Task<(IReadOnlyList<User> Items, int TotalCount)> GetPagedAsync(
        int pageNumber, int pageSize, UserListFilter filter, CancellationToken cancellationToken = default);

    Task<User?> GetByUsernameAsync(string username, CancellationToken cancellationToken = default);
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);
    Task<User?> GetByUsernameOrEmailAsync(string usernameOrEmail, CancellationToken cancellationToken = default);
    Task<bool> ExistsByUsernameAsync(string username, CancellationToken cancellationToken = default);
    Task<bool> ExistsByEmailAsync(string email, CancellationToken cancellationToken = default);
}
