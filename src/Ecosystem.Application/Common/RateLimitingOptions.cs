using System.ComponentModel.DataAnnotations;

namespace Ecosystem.Application.Common;

/// <summary>
/// Cấu hình giới hạn lưu lượng (Rate Limiting) bảo vệ API khỏi Brute-Force và DoS khi triển khai Internet (www).
/// </summary>
public sealed class RateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    public const string AuthPolicyName = "auth";
    public const string UploadPolicyName = "upload";
    public const string GlobalPolicyName = "global";

    /// <summary>
    /// Bật/tắt Rate Limiting toàn cục. Mặc định bật (true).
    /// </summary>
    public bool Enabled { get; set; } = true;

    /// <summary>
    /// Số request tối đa cho nhóm xác thực (/auth/login, /register, /refresh) trong 1 cửa sổ.
    /// </summary>
    [Range(1, 10000)]
    public int AuthPermitLimit { get; set; } = 60;

    /// <summary>
    /// Độ dài cửa sổ (giây) cho nhóm xác thực.
    /// </summary>
    [Range(1, 3600)]
    public int AuthWindowSeconds { get; set; } = 60;

    /// <summary>
    /// Số request tối đa cho nhóm tải tệp / ingestion trong 1 cửa sổ.
    /// </summary>
    [Range(1, 10000)]
    public int UploadPermitLimit { get; set; } = 60;

    /// <summary>
    /// Độ dài cửa sổ (giây) cho nhóm tải tệp / ingestion.
    /// </summary>
    [Range(1, 3600)]
    public int UploadWindowSeconds { get; set; } = 60;

    /// <summary>
    /// Số request tối đa toàn cục theo IP trong 1 cửa sổ.
    /// </summary>
    [Range(1, 100000)]
    public int GlobalPermitLimit { get; set; } = 600;

    /// <summary>
    /// Độ dài cửa sổ (giây) cho giới hạn toàn cục.
    /// </summary>
    [Range(1, 3600)]
    public int GlobalWindowSeconds { get; set; } = 60;
}
