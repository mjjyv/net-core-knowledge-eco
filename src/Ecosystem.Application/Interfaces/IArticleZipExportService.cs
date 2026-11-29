using Ecosystem.Application.DTOs;

namespace Ecosystem.Application.Interfaces;

/// <summary>
/// Hợp đồng dịch vụ xuất gói lưu trữ dự phòng dạng ZIP (Markdown + article-bundle.json + assets/) cho trình duyệt (Phase 17B - UC-WEB-06).
/// </summary>
public interface IArticleZipExportService
{
    Task<ArticleZipExportResult?> ExportArticleZipAsync(
        Guid articleId,
        string? baseUrl = null,
        CancellationToken cancellationToken = default);
}
