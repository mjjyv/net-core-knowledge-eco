using System.IO.Compression;
using System.Text.Json;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Application.Services;
using Moq;

namespace Ecosystem.UnitTests.Application;

public class ArticleZipExportServiceTests
{
    [Fact]
    public async Task ExportArticleZipAsync_ReturnsNull_WhenArticleDoesNotExist()
    {
        var articleServiceMock = new Mock<IArticleService>();
        articleServiceMock
            .Setup(s => s.GetBundleByIdAsync(It.IsAny<Guid>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((ArticleBundleDto?)null);

        var fileStorageMock = new Mock<IFileStorageService>();
        var sut = new ArticleZipExportService(articleServiceMock.Object, fileStorageMock.Object);

        var result = await sut.ExportArticleZipAsync(Guid.NewGuid());

        Assert.Null(result);
    }

    [Fact]
    public async Task ExportArticleZipAsync_PackagesMarkdownFrontmatterManifestAndLocalAssets()
    {
        var articleId = Guid.NewGuid();
        var pngBytes = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4 };
        var bundle = new ArticleBundleDto
        {
            ArticleId = articleId,
            Title = "Hướng Dẫn Export ZIP",
            Slug = "huong-dan-export-zip",
            CategoryPath = "dotnet/clean-architecture/phase-17b",
            DeepLink = $"ecosystem://article/{articleId}",
            ContentSha256 = "abc123sha256hash",
            Tags = new List<string> { "zip", "pkm" },
            MarkdownContent = "# Export ZIP\n![Diagram](/api/v1/files/diagram-1.png)\n![Missing](/api/v1/files/missing.png)",
            Attachments = new List<ArticleAttachmentLinkDto>
            {
                new() { FileName = "diagram-1.png", DownloadUrl = "https://localhost:5001/api/v1/files/diagram-1.png" },
                new() { FileName = "missing.png", DownloadUrl = "https://localhost:5001/api/v1/files/missing.png" }
            }
        };

        var articleServiceMock = new Mock<IArticleService>();
        articleServiceMock
            .Setup(s => s.GetBundleByIdAsync(articleId, "https://localhost:5001", It.IsAny<CancellationToken>()))
            .ReturnsAsync(bundle);

        var fileStorageMock = new Mock<IFileStorageService>();
        fileStorageMock
            .Setup(s => s.OpenDownloadAsync("diagram-1.png", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new FileDownloadResult
            {
                FileStream = new MemoryStream(pngBytes),
                StoredFileName = "diagram-1.png",
                ContentType = "image/png",
                SizeBytes = pngBytes.Length
            });
        fileStorageMock
            .Setup(s => s.OpenDownloadAsync("missing.png", It.IsAny<CancellationToken>()))
            .ReturnsAsync((FileDownloadResult?)null);

        var sut = new ArticleZipExportService(articleServiceMock.Object, fileStorageMock.Object);

        var zipResult = await sut.ExportArticleZipAsync(articleId, "https://localhost:5001");

        Assert.NotNull(zipResult);
        Assert.Equal("huong-dan-export-zip.zip", zipResult.FileName);
        Assert.Equal("application/zip", zipResult.ContentType);

        using var zipStream = new MemoryStream(zipResult.ContentBytes);
        using var archive = new ZipArchive(zipStream, ZipArchiveMode.Read);

        var mdEntry = archive.GetEntry("huong-dan-export-zip.md");
        var manifestEntry = archive.GetEntry("article-bundle.json");
        var assetEntry = archive.GetEntry("assets/diagram-1.png");
        var missingAssetEntry = archive.GetEntry("assets/missing.png");

        Assert.NotNull(mdEntry);
        Assert.NotNull(manifestEntry);
        Assert.NotNull(assetEntry);
        Assert.Null(missingAssetEntry);

        using (var mdReader = new StreamReader(mdEntry.Open()))
        {
            var mdContent = await mdReader.ReadToEndAsync();
            Assert.Contains("contentSha256: \"abc123sha256hash\"", mdContent);
            Assert.Contains("bundledAssets: 1", mdContent);
            Assert.Contains("![Diagram](./assets/diagram-1.png)", mdContent);
            Assert.Contains("![Missing](/api/v1/files/missing.png)", mdContent);
        }

        using (var manifestDoc = await JsonDocument.ParseAsync(manifestEntry.Open()))
        {
            Assert.Equal("abc123sha256hash", manifestDoc.RootElement.GetProperty("contentSha256").GetString());
            Assert.Equal(articleId, manifestDoc.RootElement.GetProperty("articleId").GetGuid());
        }

        using (var extractedAssetStream = new MemoryStream())
        {
            await assetEntry.Open().CopyToAsync(extractedAssetStream);
            Assert.Equal(pngBytes, extractedAssetStream.ToArray());
        }
    }
}
