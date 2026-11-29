using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Ecosystem.Application.DTOs;
using Ecosystem.Domain.Enums;
using Ecosystem.Infrastructure.Data;
using Ecosystem.Infrastructure.Data.Seed;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ecosystem.UnitTests.WebAPI;

public sealed class FullSystemE2EWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(
        Path.GetTempPath(),
        $"ecosystem_phase15_e2e_{Guid.NewGuid():N}.db");

    private readonly string _uploadPath = Path.Combine(
        Path.GetTempPath(),
        $"ecosystem_phase15_uploads_{Guid.NewGuid():N}");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={_dbPath}");
        builder.UseSetting("DatabaseProvider", "Sqlite");
        builder.UseSetting("FileStorage:UploadFolder", _uploadPath);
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

            if (Directory.Exists(_uploadPath))
            {
                try { Directory.Delete(_uploadPath, recursive: true); } catch { /* ignore cleanup locks */ }
            }
        }
    }
}

public class FullSystemE2EIntegrationTests : IClassFixture<FullSystemE2EWebApplicationFactory>
{
    private readonly FullSystemE2EWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public FullSystemE2EIntegrationTests(FullSystemE2EWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task EndToEnd_HappyPath_AllCoreCapabilitiesWorkSeamlessly()
    {
        // 1. Health & Taxonomy Overview
        var healthResp = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, healthResp.StatusCode);
        using var healthDoc = JsonDocument.Parse(await healthResp.Content.ReadAsStringAsync());
        Assert.Contains("Phase 15", healthDoc.RootElement.GetProperty("data").GetProperty("phase").GetString());

        var overviewResp = await _client.GetAsync("/api/v1/taxonomy/overview");
        Assert.Equal(HttpStatusCode.OK, overviewResp.StatusCode);

        // 2. Authenticate Host & Presenter
        var (hostToken, hostRefresh) = await LoginAsync("admin_demo", "Admin@123456");
        var (presenterToken, _) = await LoginAsync("presenter_demo", "Presenter@123456");

        // 3. Host creates Topic -> Aspect -> Category
        var unique = Guid.NewGuid().ToString("N")[..8];
        var topicResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/topics", hostToken, new TopicCreateDto
        {
            Title = $"E2E Topic {unique}",
            Slug = $"e2e-topic-{unique}",
            Description = "Kiểm thử E2E toàn hệ thống",
            OrderIndex = 10
        });
        Assert.Equal(HttpStatusCode.Created, topicResp.StatusCode);
        var topicId = await ExtractIdAsync(topicResp);

        var aspectResp = await SendJsonAsync(HttpMethod.Post, $"/api/v1/topics/{topicId}/aspects", hostToken, new AspectCreateDto
        {
            Title = $"E2E Aspect {unique}",
            Slug = $"e2e-aspect-{unique}",
            Description = "Khía cạnh E2E",
            OrderIndex = 1
        });
        Assert.Equal(HttpStatusCode.Created, aspectResp.StatusCode);
        var aspectId = await ExtractIdAsync(aspectResp);

        var categoryResp = await SendJsonAsync(HttpMethod.Post, $"/api/v1/aspects/{aspectId}/categories", hostToken, new CategoryCreateDto
        {
            Title = $"E2E Category {unique}",
            Slug = $"e2e-cat-{unique}",
            Description = "Chuyên mục E2E",
            OrderIndex = 1
        });
        Assert.Equal(HttpStatusCode.Created, categoryResp.StatusCode);
        var categoryId = await ExtractIdAsync(categoryResp);

        // 4. Presenter uploads a valid PNG file (Magic Bytes verified)
        var validPng = new byte[]
        {
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
            0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
            0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xDE
        };
        using var uploadForm = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(validPng);
        fileContent.Headers.ContentType = MediaTypeHeaderValue.Parse("image/png");
        uploadForm.Add(fileContent, "file", $"diagram-{unique}.png");

        using var uploadReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/files/upload") { Content = uploadForm };
        uploadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);
        var uploadResp = await _client.SendAsync(uploadReq);
        Assert.Equal(HttpStatusCode.Created, uploadResp.StatusCode);
        using var uploadDoc = JsonDocument.Parse(await uploadResp.Content.ReadAsStringAsync());
        var storedFileName = uploadDoc.RootElement.GetProperty("data").GetProperty("storedFileName").GetString()!;

        var downloadResp = await _client.GetAsync($"/api/v1/files/{storedFileName}");
        Assert.Equal(HttpStatusCode.OK, downloadResp.StatusCode);

        // 5. Presenter creates Published Article referencing the uploaded diagram
        var articleResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/articles", presenterToken, new ArticleCreateDto
        {
            CategoryId = categoryId,
            Title = $"E2E Knowledge Article {unique}",
            Slug = $"e2e-article-{unique}",
            Summary = "Tóm tắt E2E luồng xuất bản và đồng bộ",
            MarkdownContent = $"# E2E Guide\n![Architecture](/api/v1/files/{storedFileName})",
            Status = ArticleStatus.Published,
            ReadingTimeMinutes = 5,
            Tags = new List<string> { "e2e", "phase15" }
        });
        Assert.Equal(HttpStatusCode.Created, articleResp.StatusCode);
        var articleId = await ExtractIdAsync(articleResp);

        // 6. Pagination, Filtering & X-Pagination header check
        var pagedResp = await _client.GetAsync($"/api/v1/articles?categoryId={categoryId}&searchTerm={unique}&pageNumber=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, pagedResp.StatusCode);
        Assert.True(pagedResp.Headers.Contains("X-Pagination"));
        using var pagedDoc = JsonDocument.Parse(await pagedResp.Content.ReadAsStringAsync());
        Assert.Equal(1, pagedDoc.RootElement.GetProperty("data").GetProperty("totalCount").GetInt32());

        // 7. Export ecosystem://bundle
        var bundleResp = await _client.GetAsync($"/api/v1/articles/{articleId}/bundle");
        Assert.Equal(HttpStatusCode.OK, bundleResp.StatusCode);
        using var bundleDoc = JsonDocument.Parse(await bundleResp.Content.ReadAsStringAsync());
        var bundleData = bundleDoc.RootElement.GetProperty("data");
        Assert.Equal($"e2e-topic-{unique}/e2e-aspect-{unique}/e2e-cat-{unique}",
            bundleData.GetProperty("categoryPath").GetString());
        Assert.Equal($"ecosystem://article/e2e-article-{unique}",
            bundleData.GetProperty("deepLink").GetString());
        Assert.Contains(storedFileName, bundleData.GetProperty("attachments")[0].GetProperty("fileName").GetString());

        // 8. SignalR Negotiate with Query access_token on both Hubs
        foreach (var hub in new[] { "collaboration", "classroom" })
        {
            var negResp = await _client.PostAsync($"/hubs/{hub}/negotiate?negotiateVersion=1&access_token={presenterToken}", null);
            Assert.Equal(HttpStatusCode.OK, negResp.StatusCode);
        }

        // 9. Refresh Token Rotation + Logout
        var refreshResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/refresh", null, new RefreshTokenRequestDto
        {
            RefreshToken = hostRefresh
        });
        Assert.Equal(HttpStatusCode.OK, refreshResp.StatusCode);
        using var refreshDoc = JsonDocument.Parse(await refreshResp.Content.ReadAsStringAsync());
        var rotatedAccess = refreshDoc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        var rotatedRefresh = refreshDoc.RootElement.GetProperty("data").GetProperty("refreshToken").GetString()!;

        var logoutResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/logout", rotatedAccess, new LogoutRequestDto
        {
            RefreshToken = rotatedRefresh
        });
        Assert.Equal(HttpStatusCode.OK, logoutResp.StatusCode);

        // Reusing revoked refresh token must fail -> 401
        var reusedResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/refresh", null, new RefreshTokenRequestDto
        {
            RefreshToken = rotatedRefresh
        });
        Assert.Equal(HttpStatusCode.Unauthorized, reusedResp.StatusCode);
    }

    [Fact]
    public async Task EndToEnd_NegativeAndBoundaryCases_ReturnRfc7807ProblemDetails()
    {
        var (presenterToken, _) = await LoginAsync("presenter_demo", "Presenter@123456");

        // 1. Wrong password -> 401 ProblemDetails
        var badLogin = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/login", null, new LoginRequestDto
        {
            Username = "admin_demo",
            Password = "WrongPassword!"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, badLogin.StatusCode);

        // 2. Duplicate registration -> 409 Conflict
        var dupReg = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/register", null, new UserRegisterDto
        {
            Username = "admin_demo",
            Email = "admin@ecosystem.vn",
            Password = "Password123",
            ConfirmPassword = "Password123",
            Age = 22
        });
        Assert.Equal(HttpStatusCode.Conflict, dupReg.StatusCode);

        // 3. Non-existent Article -> 404 ProblemDetails + X-Request-Id header
        var notFound = await _client.GetAsync($"/api/v1/articles/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, notFound.StatusCode);
        Assert.True(notFound.Headers.Contains("X-Request-Id"));
        using var nfDoc = JsonDocument.Parse(await notFound.Content.ReadAsStringAsync());
        Assert.Equal(404, nfDoc.RootElement.GetProperty("status").GetInt32());

        // 4. Forbidden extension (.exe) upload -> 400 BadRequest
        using var badForm = new MultipartFormDataContent();
        var exeContent = new ByteArrayContent(new byte[] { 0x4D, 0x5A, 0x90, 0x00 });
        exeContent.Headers.ContentType = MediaTypeHeaderValue.Parse("application/octet-stream");
        badForm.Add(exeContent, "file", "malware.exe");

        using var badUploadReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/files/upload") { Content = badForm };
        badUploadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);
        var badUploadResp = await _client.SendAsync(badUploadReq);
        Assert.Equal(HttpStatusCode.BadRequest, badUploadResp.StatusCode);

        // 5. Boundary pagination clamping: pageNumber=0 -> 1, pageSize=99 -> 50 (anti-DoS)
        var clampedPage = await _client.GetAsync("/api/v1/articles?pageNumber=0&pageSize=99");
        Assert.Equal(HttpStatusCode.OK, clampedPage.StatusCode);
        using var clampedDoc = JsonDocument.Parse(await clampedPage.Content.ReadAsStringAsync());
        var clampedData = clampedDoc.RootElement.GetProperty("data");
        Assert.Equal(1, clampedData.GetProperty("pageNumber").GetInt32());
        Assert.Equal(50, clampedData.GetProperty("pageSize").GetInt32());

        // 6. Validation failure (empty Title + invalid Slug) -> 400 BadRequest
        var badArticle = await SendJsonAsync(HttpMethod.Post, "/api/v1/articles", presenterToken, new ArticleCreateDto
        {
            CategoryId = Guid.Parse("11111111-aaaa-c111-1111-111111111111"),
            Title = "",
            Slug = "INVALID SLUG!",
            MarkdownContent = ""
        });
        Assert.Equal(HttpStatusCode.BadRequest, badArticle.StatusCode);
    }

    [Fact]
    public async Task EndToEnd_AuthorizationAndOwnership_EnforceRoleAndResourcePolicies()
    {
        var (hostToken, _) = await LoginAsync("admin_demo", "Admin@123456");
        var (presenterToken, _) = await LoginAsync("presenter_demo", "Presenter@123456");
        var (audienceToken, _) = await LoginAsync("user_demo", "User@123456");

        var categoryId = Guid.Parse("11111111-aaaa-c111-1111-111111111111");
        var hostOwnedArticleId = Guid.Parse("11111111-aaaa-c111-a001-111111111111");

        // 1. Anonymous cannot create Article -> 401
        var anonCreate = await SendJsonAsync(HttpMethod.Post, "/api/v1/articles", null, new ArticleCreateDto
        {
            CategoryId = categoryId,
            Title = "Anonymous Attempt",
            Summary = "Should be 401",
            MarkdownContent = "# Denied",
            Status = ArticleStatus.Draft
        });
        Assert.Equal(HttpStatusCode.Unauthorized, anonCreate.StatusCode);

        // 2. Audience cannot create Topic or Article -> 403 Forbidden
        var audienceTopic = await SendJsonAsync(HttpMethod.Post, "/api/v1/topics", audienceToken, new TopicCreateDto
        {
            Title = "Audience Forbidden Topic",
            Slug = $"aud-forbid-{Guid.NewGuid():N}"[..20]
        });
        Assert.Equal(HttpStatusCode.Forbidden, audienceTopic.StatusCode);

        var audienceArticle = await SendJsonAsync(HttpMethod.Post, "/api/v1/articles", audienceToken, new ArticleCreateDto
        {
            CategoryId = categoryId,
            Title = "Audience Article Attempt",
            Summary = "Should be 403",
            MarkdownContent = "# Forbidden",
            Status = ArticleStatus.Draft
        });
        Assert.Equal(HttpStatusCode.Forbidden, audienceArticle.StatusCode);

        // 3. Presenter cannot delete an Article owned by Host -> 403 Forbidden
        using var presenterDeleteHostArticle = new HttpRequestMessage(HttpMethod.Delete, $"/api/v1/articles/{hostOwnedArticleId}");
        presenterDeleteHostArticle.Headers.Authorization = new AuthenticationHeaderValue("Bearer", presenterToken);
        var deleteResp = await _client.SendAsync(presenterDeleteHostArticle);
        Assert.Equal(HttpStatusCode.Forbidden, deleteResp.StatusCode);

        // 4. Register Underage (Age = 16 -> 400 validation) vs Adult (Age = 24 -> 201 + AdultOnly 200 OK)
        var userSuffix = Guid.NewGuid().ToString("N")[..6];
        var minorResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/register", null, new UserRegisterDto
        {
            Username = $"minor_{userSuffix}",
            Email = $"minor_{userSuffix}@ecosystem.vn",
            Password = "Password123",
            ConfirmPassword = "Password123",
            Age = 16
        });
        Assert.Equal(HttpStatusCode.BadRequest, minorResp.StatusCode);

        var adultRegResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/register", null, new UserRegisterDto
        {
            Username = $"adult_{userSuffix}",
            Email = $"adult_{userSuffix}@ecosystem.vn",
            Password = "Password123",
            ConfirmPassword = "Password123",
            Age = 24
        });
        Assert.Equal(HttpStatusCode.Created, adultRegResp.StatusCode);
        using var adultDoc = JsonDocument.Parse(await adultRegResp.Content.ReadAsStringAsync());
        var adultToken = adultDoc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        using var adultReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/adult-verified");
        adultReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adultToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(adultReq)).StatusCode);

        using var hostAdultReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/adult-verified");
        hostAdultReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", hostToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(hostAdultReq)).StatusCode);
    }

    [Fact]
    public async Task SeedData_ContainsEnrichedArticlesClassroomSessionsAndIdempotentShowcase()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var sessions = await db.ClassroomSessions.AsNoTracking().ToListAsync();
        Assert.Equal(2, sessions.Count);
        Assert.Contains(sessions, s => s.RoomCode == "NET801" && s.Status == SessionStatus.Active);
        Assert.Contains(sessions, s => s.RoomCode == "ARCH02" && s.Status == SessionStatus.Scheduled);

        var archArticle = await db.Articles.AsNoTracking()
            .FirstAsync(a => a.Id == Guid.Parse("11111111-aaaa-c111-a001-111111111111"));
        Assert.Contains("```mermaid", archArticle.MarkdownContent);
        Assert.Contains("/api/v1/files/", archArticle.MarkdownContent);

        // Showcase seed runs idempotently
        await DatabaseSeeder.SeedShowcaseDataAsync(db);
        await DatabaseSeeder.SeedShowcaseDataAsync(db);

        Assert.True(await db.Topics.AnyAsync(t => t.Slug == "tri-tue-nhan-tao-va-pkm"));
        Assert.Single(await db.Topics.Where(t => t.Slug == "tri-tue-nhan-tao-va-pkm").ToListAsync());
    }

    private async Task<(string AccessToken, string RefreshToken)> LoginAsync(string username, string password)
    {
        var resp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/login", null, new LoginRequestDto
        {
            Username = username,
            Password = password
        });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        var data = doc.RootElement.GetProperty("data");
        return (data.GetProperty("accessToken").GetString()!, data.GetProperty("refreshToken").GetString()!);
    }

    private Task<HttpResponseMessage> SendJsonAsync<T>(HttpMethod method, string url, string? bearerToken, T payload)
    {
        var req = new HttpRequestMessage(method, url)
        {
            Content = JsonContent.Create(payload)
        };
        if (!string.IsNullOrWhiteSpace(bearerToken))
        {
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);
        }

        return _client.SendAsync(req);
    }

    private static async Task<Guid> ExtractIdAsync(HttpResponseMessage response)
    {
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("data").GetProperty("id").GetGuid();
    }
}
