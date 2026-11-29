namespace Ecosystem.Application.DTOs;

/// <summary>
/// Kết quả xuất bản gói dự phòng ZIP (Markdown + article-bundle.json + assets/) cho trình duyệt (Phase 17B - UC-WEB-06).
/// </summary>
public sealed class ArticleZipExportResult
{
    public required string FileName { get; init; }
    public string ContentType { get; init; } = "application/zip";
    public required byte[] ContentBytes { get; init; }
}
