using Ecosystem.Application.DTOs;
using Ecosystem.Domain.Enums;

namespace Ecosystem.Application.Interfaces;

/// <summary>
/// Giao diện dịch vụ quản lý người dùng và đăng ký tài khoản (Bài tập 1 &amp; 3 - Buổi 4).
/// </summary>
public interface IUserService
{
    /// <summary>
    /// Đăng ký tài khoản người dùng mới với xác thực DTO và kiểm tra trùng lặp.
    /// </summary>
    Task<UserResponseDto> RegisterAsync(UserRegisterDto dto);

    /// <summary>
    /// Lấy danh sách toàn bộ người dùng đã đăng ký (an toàn, không lộ mật khẩu).
    /// </summary>
    Task<IEnumerable<UserResponseDto>> GetAllUsersAsync();

    /// <summary>
    /// Lấy thông tin người dùng theo Id.
    /// </summary>
    Task<UserResponseDto?> GetUserByIdAsync(Guid id);

    /// <summary>
    /// Cập nhật vai trò người dùng (chỉ dành cho Host, chặn tự hạ quyền chính mình).
    /// </summary>
    Task<UserResponseDto?> UpdateUserRoleAsync(Guid targetUserId, UserRole newRole, Guid actorUserId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Kích hoạt hoặc khóa tài khoản người dùng (chỉ dành cho Host, chặn tự khóa chính mình).
    /// </summary>
    Task<UserResponseDto?> UpdateUserStatusAsync(Guid targetUserId, bool isActive, Guid actorUserId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Xóa mềm tài khoản người dùng (chỉ dành cho Host, chặn tự xóa chính mình).
    /// </summary>
    Task<bool> DeleteUserAsync(Guid targetUserId, Guid actorUserId, CancellationToken cancellationToken = default);
}
