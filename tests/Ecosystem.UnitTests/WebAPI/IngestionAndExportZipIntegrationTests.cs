using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Ecosystem.Application.DTOs;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Enums;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Ecosystem.UnitTests.WebAPI;

public sealed class FakeYouTubeTranscriptProvider : IYouTubeTranscriptProvider
{
    public const string FailingVideoId = "FAIL0000001";

    public Task<YouTubeTranscriptResultDto> FetchTranscriptAsync(
        string videoId,
        string preferredLanguage = "vi",
        CancellationToken cancellationToken = default)
    {
        if (string.Equals(videoId, FailingVideoId, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Video test mô phỏng lỗi không có phụ đề khả dụng.");
        }

        return Task.FromResult(new YouTubeTranscriptResultDto
        {
            VideoId = videoId,
            VideoTitle = $"Video Kiến Thức Phase 17B ({videoId})",
            LanguageCode = preferredLanguage,
            Cues = new[]
            {
                new YouTubeTranscriptCueDto(0.0, 4.0, "Xin chào đến với bài giảng &lt;b&gt;Channel&lt;/b&gt;."),
                new YouTubeTranscriptCueDto(65.0, 5.0, "Áp dụng BackgroundService trong WebAPI.")
            }
        });
    }
}

public sealed class IngestionAndZipWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(
        Path.GetTempPath(),
        $"ecosystem_phase17b_test_{Guid.NewGuid():N}.db");

    public string UploadDirectory { get; } = Path.Combine(
        Path.GetTempPath(),
        $"ecosystem_phase17b_uploads_{Guid.NewGuid():N}");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        Directory.CreateDirectory(UploadDirectory);

        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={_dbPath}");
        builder.UseSetting("DatabaseProvider", "Sqlite");
        builder.UseSetting("FileStorage:UploadFolder", UploadDirectory);

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IYouTubeTranscriptProvider>();
            services.AddScoped<IYouTubeTranscriptProvider, FakeYouTubeTranscriptProvider>();
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            foreach (var suffix in new[] { string.Empty, "-wal", "-shm" })
            {
                var file = _dbPath + suffix;
                if (File.Exists(file))
                {
                    try { File.Delete(file); } catch { /* ignore cleanup locks */ }
                }
            }

            if (Directory.Exists(UploadDirectory))
            {
                try { Directory.Delete(UploadDirectory, recursive: true); } catch { /* ignore cleanup locks */ }
            }
        }
    }
}

public class IngestionAndExportZipIntegrationTests : IClassFixture<IngestionAndZipWebApplicationFactory>
{
    private static readonly Guid CleanArchCategoryId = Guid.Parse("11111111-aaaa-c111-1111-111111111111");
    private readonly HttpClient _client;

    public IngestionAndExportZipIntegrationTests(IngestionAndZipWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task PostYouTubeIngestion_EnforcesAuthorizationAndValidation()
    {
        var payload = new YouTubeIngestionRequestDto
        {
            VideoUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            CategoryId = CleanArchCategoryId
        };

        // 1. Anonymous -> 401
        var anonResp = await _client.PostAsJsonAsync("/api/v1/ingestion/youtube", payload);
        Assert.Equal(HttpStatusCode.Unauthorized, anonResp.StatusCode);

        // 2. Audience role -> 403
        var audienceToken = await LoginAsync("user_demo", "User@123456");
        using (var forbiddenReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ingestion/youtube")
        {
            Content = JsonContent.Create(payload)
        })
        {
            forbiddenReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", audienceToken);
            var forbiddenResp = await _client.SendAsync(forbiddenReq);
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenResp.StatusCode);
        }

        // 3. Invalid YouTube URL as Presenter -> 400
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");
        using (var invalidUrlReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ingestion/youtube")
        {
            Content = JsonContent.Create(new YouTubeIngestionRequestDto
            {
                VideoUrl = "https://invalid-domain.example/video/12345",
                CategoryId = CleanArchCategoryId
            })
        })
        {
            invalidUrlReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);
            var invalidUrlResp = await _client.SendAsync(invalidUrlReq);
            Assert.Equal(HttpStatusCode.BadRequest, invalidUrlResp.StatusCode);
        }

        // 4. Nonexistent CategoryId as Presenter -> 400
        using (var missingCatReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ingestion/youtube")
        {
            Content = JsonContent.Create(new YouTubeIngestionRequestDto
            {
                VideoUrl = "https://youtu.be/dQw4w9WgXcQ",
                CategoryId = Guid.NewGuid()
            })
        })
        {
            missingCatReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);
            var missingCatResp = await _client.SendAsync(missingCatReq);
            Assert.Equal(HttpStatusCode.BadRequest, missingCatResp.StatusCode);
        }
    }

    [Fact]
    public async Task YouTubeIngestion_Returns202Accepted_WorkerCreatesArticleWithSha256AndBlocks()
    {
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");
        var payload = new YouTubeIngestionRequestDto
        {
            VideoUrl = "https://www.youtube.com/watch?v=abc123XYZ89",
            CategoryId = CleanArchCategoryId,
            Title = $"Bài Giảng YouTube Tự Động {Guid.NewGuid():N}"[..36],
            LanguageCode = "vi",
            Status = ArticleStatus.Published,
            Tags = new List<string> { "youtube", "ingestion", "phase17b" }
        };

        using var enqueueReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ingestion/youtube")
        {
            Content = JsonContent.Create(payload)
        };
        enqueueReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);

        var enqueueResp = await _client.SendAsync(enqueueReq);
        Assert.Equal(HttpStatusCode.Accepted, enqueueResp.StatusCode);
        Assert.NotNull(enqueueResp.Headers.Location);

        using var acceptedDoc = JsonDocument.Parse(await enqueueResp.Content.ReadAsStringAsync());
        var acceptedData = acceptedDoc.RootElement.GetProperty("data");
        var taskId = acceptedData.GetProperty("taskId").GetGuid();
        Assert.Equal("abc123XYZ89", acceptedData.GetProperty("videoId").GetString());

        JsonElement finalTaskData = await PollTaskUntilTerminalAsync(taskId, presenterToken);
        Assert.Equal((int)IngestionTaskState.Completed, finalTaskData.GetProperty("status").GetInt32());

        var articleId = finalTaskData.GetProperty("articleId").GetGuid();
        var articleSlug = finalTaskData.GetProperty("articleSlug").GetString();
        Assert.NotEqual(Guid.Empty, articleId);
        Assert.False(string.IsNullOrWhiteSpace(articleSlug));

        var articleResp = await _client.GetAsync($"/api/v1/articles/slug/{articleSlug}");
        Assert.Equal(HttpStatusCode.OK, articleResp.StatusCode);

        using var articleDoc = JsonDocument.Parse(await articleResp.Content.ReadAsStringAsync());
        var articleData = articleDoc.RootElement.GetProperty("data");
        var markdownContent = articleData.GetProperty("markdownContent").GetString() ?? string.Empty;
        var contentSha256 = articleData.GetProperty("contentSha256").GetString();

        Assert.Contains("[[00:00]](https://www.youtube.com/watch?v=abc123XYZ89&t=0s)", markdownContent);
        Assert.Contains("[[01:05]](https://www.youtube.com/watch?v=abc123XYZ89&t=65s)", markdownContent);
        Assert.DoesNotContain("<b>", markdownContent);
        Assert.False(string.IsNullOrWhiteSpace(contentSha256));
    }

    [Fact]
    public async Task YouTubeIngestion_ProviderFailure_TransitionsTaskToFailedWithoutCrashingWorker()
    {
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");

        // 1. Job lỗi do không có phụ đề
        using var failReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ingestion/youtube")
        {
            Content = JsonContent.Create(new YouTubeIngestionRequestDto
            {
                VideoUrl = $"https://www.youtube.com/watch?v={FakeYouTubeTranscriptProvider.FailingVideoId}",
                CategoryId = CleanArchCategoryId
            })
        };
        failReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);

        var failResp = await _client.SendAsync(failReq);
        Assert.Equal(HttpStatusCode.Accepted, failResp.StatusCode);
        using var failDoc = JsonDocument.Parse(await failResp.Content.ReadAsStringAsync());
        var failingTaskId = failDoc.RootElement.GetProperty("data").GetProperty("taskId").GetGuid();

        var failedStatus = await PollTaskUntilTerminalAsync(failingTaskId, presenterToken);
        Assert.Equal((int)IngestionTaskState.Failed, failedStatus.GetProperty("status").GetInt32());
        Assert.Contains("không có phụ đề", failedStatus.GetProperty("errorMessage").GetString(), StringComparison.OrdinalIgnoreCase);

        // 2. Worker vẫn sống và xử lý job tiếp theo dùng RawSubtitleContent
        using var recoveryReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ingestion/youtube")
        {
            Content = JsonContent.Create(new YouTubeIngestionRequestDto
            {
                VideoUrl = "https://youtu.be/RECOVER1234",
                CategoryId = CleanArchCategoryId,
                Title = $"Manual Subtitle Recovery {Guid.NewGuid():N}"[..36],
                RawSubtitleContent = "00:00:01.000 --> 00:00:04.000\nPhụ đề thủ công vẫn hoạt động ổn định."
            })
        };
        recoveryReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);

        var recoveryResp = await _client.SendAsync(recoveryReq);
        Assert.Equal(HttpStatusCode.Accepted, recoveryResp.StatusCode);
        using var recoveryDoc = JsonDocument.Parse(await recoveryResp.Content.ReadAsStringAsync());
        var recoveryTaskId = recoveryDoc.RootElement.GetProperty("data").GetProperty("taskId").GetGuid();

        var completedStatus = await PollTaskUntilTerminalAsync(recoveryTaskId, presenterToken);
        Assert.Equal((int)IngestionTaskState.Completed, completedStatus.GetProperty("status").GetInt32());
    }

    [Fact]
    public async Task ExportArticleZip_PackagesUploadedBinaryAssetAndBundleMetadata()
    {
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");

        // 1. Upload tệp PNG thật qua /api/v1/files/upload
        var pngHeader = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52 };
        using var uploadContent = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(pngHeader);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        uploadContent.Add(fileContent, "file", "diagram-export-test.png");

        using var uploadReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/files/upload")
        {
            Content = uploadContent
        };
        uploadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);

        var uploadResp = await _client.SendAsync(uploadReq);
        Assert.Equal(HttpStatusCode.Created, uploadResp.StatusCode);
        using var uploadDoc = JsonDocument.Parse(await uploadResp.Content.ReadAsStringAsync());
        var storedFileName = uploadDoc.RootElement.GetProperty("data").GetProperty("storedFileName").GetString()!;

        // 2. Tạo bài viết nhúng ảnh vừa upload
        var slug = $"zip-fallback-{Guid.NewGuid():N}"[..24];
        using var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/articles")
        {
            Content = JsonContent.Create(new ArticleCreateDto
            {
                CategoryId = CleanArchCategoryId,
                Title = "Bài Viết Export ZIP Fallback Test",
                Slug = slug,
                Summary = "Kiểm chứng tải về gói ZIP cho Web Portal MVP",
                MarkdownContent = $"# Export ZIP Fallback\n\n![Architecture](/api/v1/files/{storedFileName})",
                Status = ArticleStatus.Published,
                Tags = new List<string> { "export", "zip" }
            })
        };
        createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);

        var createResp = await _client.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        using var createDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync());
        var articleId = createDoc.RootElement.GetProperty("data").GetProperty("id").GetGuid();

        // 3. Tải gói ZIP từ GET /api/v1/articles/{id}/export-zip (AllowAnonymous)
        var zipResp = await _client.GetAsync($"/api/v1/articles/{articleId}/export-zip");
        Assert.Equal(HttpStatusCode.OK, zipResp.StatusCode);
        Assert.Equal("application/zip", zipResp.Content.Headers.ContentType?.MediaType);

        var zipBytes = await zipResp.Content.ReadAsByteArrayAsync();
        using var zipStream = new MemoryStream(zipBytes);
        using var archive = new ZipArchive(zipStream, ZipArchiveMode.Read);

        var mdEntry = archive.GetEntry($"{slug}.md");
        var manifestEntry = archive.GetEntry("article-bundle.json");
        var assetEntry = archive.GetEntry($"assets/{storedFileName}");

        Assert.NotNull(mdEntry);
        Assert.NotNull(manifestEntry);
        Assert.NotNull(assetEntry);

        using (var mdReader = new StreamReader(mdEntry.Open()))
        {
            var mdContent = await mdReader.ReadToEndAsync();
            Assert.Contains($"![Architecture](./assets/{storedFileName})", mdContent);
            Assert.Contains("categoryPath:", mdContent);
        }

        using (var assetMs = new MemoryStream())
        {
            await assetEntry.Open().CopyToAsync(assetMs);
            Assert.Equal(pngHeader, assetMs.ToArray());
        }

        // 4. ID không tồn tại -> 404 NotFound
        var notFoundResp = await _client.GetAsync($"/api/v1/articles/{Guid.NewGuid()}/export-zip");
        Assert.Equal(HttpStatusCode.NotFound, notFoundResp.StatusCode);
    }

    private async Task<JsonElement> PollTaskUntilTerminalAsync(Guid taskId, string bearerToken)
    {
        for (var attempt = 0; attempt < 40; attempt++)
        {
            using var statusReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/ingestion/tasks/{taskId}");
            statusReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);

            var resp = await _client.SendAsync(statusReq);
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var data = doc.RootElement.GetProperty("data").Clone();
            var state = (IngestionTaskState)data.GetProperty("status").GetInt32();
            if (state is IngestionTaskState.Completed or IngestionTaskState.Failed)
            {
                return data;
            }

            await Task.Delay(50);
        }

        throw new TimeoutException($"YouTube ingestion task '{taskId}' did not reach terminal state in time.");
    }

    private async Task<string> LoginAsync(string username, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
        {
            Username = username,
            Password = password
        });
        response.EnsureSuccessStatusCode();

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
    }
}
