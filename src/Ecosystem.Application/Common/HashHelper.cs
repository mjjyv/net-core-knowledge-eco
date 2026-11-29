using System.Security.Cryptography;
using System.Text;

namespace Ecosystem.Application.Common;

/// <summary>
/// Công cụ băm SHA-256 chuẩn hóa phục vụ kiểm tra toàn vẹn nội dung bài viết khi đồng bộ PKM (Phase 16).
/// </summary>
public static class HashHelper
{
    /// <summary>
    /// Tính chuỗi SHA-256 hex viết thường (64 ký tự) từ chuỗi UTF-8 đầu vào.
    /// </summary>
    public static string ComputeSha256Hex(string? input)
    {
        var normalized = (input ?? string.Empty).Replace("\r\n", "\n");
        var bytes = Encoding.UTF8.GetBytes(normalized);
        var hashBytes = SHA256.HashData(bytes);
        return Convert.ToHexString(hashBytes).ToLowerInvariant();
    }
}
