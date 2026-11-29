using System.IO.Compression;
using System.Text;
using System.Text.Json;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;

namespace Ecosystem.Application.Services;

/// <summary>
/// Đóng gói bài viết thành tệp ZIP tự chứa (YAML Frontmatter + Markdown + article-bundle.json + assets/)
/// phục vụ Browser Export Fallback khi máy người dùng chưa cài Desktop App (Phase 17B - UC-WEB-06).
/// </summary>
public sealed class ArticleZipExportService : IArticleZipExportService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    private readonly IArticleService _articleService;
    private readonly IFileStorageService _fileStorageService;

    public ArticleZipExportService(
        IArticleService articleService,
        IFileStorageService fileStorageService)
    {
        _articleService = articleService;
        _fileStorageService = fileStorageService;
    }

    public async Task<ArticleZipExportResult?> ExportArticleZipAsync(
        Guid articleId,
        string? baseUrl = null,
        CancellationToken cancellationToken = default)
    {
        var bundle = await _articleService.GetBundleByIdAsync(articleId, baseUrl, cancellationToken);
        if (bundle == null)
        {
            return null;
        }

        var safeSlug = SanitizeSlugForFileName(bundle.Slug, articleId);
        var markdownText = bundle.MarkdownContent ?? string.Empty;

        using var memoryStream = new MemoryStream();
        using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, leaveOpen: true))
        {
            var bundledAssets = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

            foreach (var attachment in bundle.Attachments.DistinctBy(a => a.FileName, StringComparer.OrdinalIgnoreCase))
            {
                if (string.IsNullOrWhiteSpace(attachment.FileName))
                {
                    continue;
                }

                FileDownloadResult? download = null;
                try
                {
                    download = await _fileStorageService.OpenDownloadAsync(attachment.FileName, cancellationToken);
                }
                catch (ArgumentException)
                {
                    // Bỏ qua nếu tên tệp trong Markdown không hợp lệ hoặc có ký tự điều hướng đường dẫn
                    continue;
                }

                if (download == null)
                {
                    continue;
                }

                await using (download)
                {
                    var assetEntryPath = $"assets/{download.StoredFileName}";
                    var assetEntry = archive.CreateEntry(assetEntryPath, CompressionLevel.Optimal);
                    await using var entryStream = assetEntry.Open();
                    await download.FileStream.CopyToAsync(entryStream, cancellationToken);

                    bundledAssets[attachment.FileName] = $"./{assetEntryPath}";
                    if (!string.IsNullOrWhiteSpace(attachment.DownloadUrl))
                    {
                        markdownText = markdownText.Replace(
                            attachment.DownloadUrl,
                            $"./{assetEntryPath}",
                            StringComparison.OrdinalIgnoreCase);
                    }

                    markdownText = markdownText.Replace(
                        $"/api/v1/files/{attachment.FileName}",
                        $"./{assetEntryPath}",
                        StringComparison.OrdinalIgnoreCase);
                }
            }

            var markdownWithFrontmatter = BuildFrontmatter(bundle, bundledAssets.Count) + markdownText;
            var mdEntry = archive.CreateEntry($"{safeSlug}.md", CompressionLevel.Optimal);
            await using (var mdWriter = new StreamWriter(mdEntry.Open(), new UTF8Encoding(encoderShouldEmitUTF8Identifier: false)))
            {
                await mdWriter.WriteAsync(markdownWithFrontmatter.AsMemory(), cancellationToken);
            }

            var manifestEntry = archive.CreateEntry("article-bundle.json", CompressionLevel.Optimal);
            await using (var manifestStream = manifestEntry.Open())
            {
                await JsonSerializer.SerializeAsync(manifestStream, bundle, JsonOptions, cancellationToken);
            }
        }

        return new ArticleZipExportResult
        {
            FileName = $"{safeSlug}.zip",
            ContentType = "application/zip",
            ContentBytes = memoryStream.ToArray()
        };
    }

    private static string BuildFrontmatter(ArticleBundleDto bundle, int bundledAssetCount)
    {
        var sb = new StringBuilder();
        sb.AppendLine("---");
        sb.AppendLine($"id: \"{bundle.ArticleId}\"");
        sb.AppendLine($"title: \"{EscapeYaml(bundle.Title)}\"");
        sb.AppendLine($"slug: \"{EscapeYaml(bundle.Slug)}\"");
        sb.AppendLine($"categoryPath: \"{EscapeYaml(bundle.CategoryPath)}\"");
        sb.AppendLine($"deepLink: \"{EscapeYaml(bundle.DeepLink)}\"");
        sb.AppendLine($"contentSha256: \"{EscapeYaml(bundle.ContentSha256)}\"");
        sb.AppendLine($"exportedAt: \"{bundle.ExportedAt:O}\"");
        sb.AppendLine($"bundledAssets: {bundledAssetCount}");
        if (bundle.Tags.Count > 0)
        {
            sb.AppendLine("tags:");
            foreach (var tag in bundle.Tags)
            {
                sb.AppendLine($"  - \"{EscapeYaml(tag)}\"");
            }
        }
        else
        {
            sb.AppendLine("tags: []");
        }

        sb.AppendLine("---");
        sb.AppendLine();
        return sb.ToString();
    }

    private static string EscapeYaml(string value)
    {
        return (value ?? string.Empty).Replace("\\", "\\\\", StringComparison.Ordinal).Replace("\"", "\\\"", StringComparison.Ordinal);
    }

    private static string SanitizeSlugForFileName(string? slug, Guid articleId)
    {
        if (string.IsNullOrWhiteSpace(slug))
        {
            return $"article-{articleId:N}";
        }

        var invalidChars = Path.GetInvalidFileNameChars();
        var cleaned = new string(slug.Trim().Select(c => invalidChars.Contains(c) ? '-' : c).ToArray());
        return string.IsNullOrWhiteSpace(cleaned) ? $"article-{articleId:N}" : cleaned;
    }
}
