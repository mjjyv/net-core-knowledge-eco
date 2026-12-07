using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Ecosystem.Application.DTOs;
using Ecosystem.Domain.Enums;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Ecosystem.UnitTests.WebAPI;

public sealed class SessionsAndSchemaV2WebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(
        Path.GetTempPath(),
        $"ecosystem_phase16_test_{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={_dbPath}");
        builder.UseSetting("DatabaseProvider", "Sqlite");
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
        }
    }
}

public class SessionsAndSchemaV2IntegrationTests : IClassFixture<SessionsAndSchemaV2WebApplicationFactory>
{
    private static readonly Guid CleanArchCategoryId = Guid.Parse("11111111-aaaa-c111-1111-111111111111");
    private static readonly Guid AudienceUserId = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
    private readonly HttpClient _client;

    public SessionsAndSchemaV2IntegrationTests(SessionsAndSchemaV2WebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Article_Sha256BlocksBundle_AndOptimisticConcurrency409_WorkCorrectly()
    {
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");
        var unique = Guid.NewGuid().ToString("N")[..8];

        // 1. Create Article with multi-block Markdown
        var createResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/articles", presenterToken, new ArticleCreateDto
        {
            CategoryId = CleanArchCategoryId,
            Title = $"Schema v2 Article {unique}",
            Slug = $"schema-v2-{unique}",
            Summary = "Kiểm chứng ContentSha256, ArticleBlocks và Optimistic Concurrency",
            MarkdownContent = "# Tổng Quan\n\nĐoạn văn thứ nhất.\n\n```mermaid\nflowchart LR\n  A --> B\n```",
            Status = ArticleStatus.Published,
            Tags = new List<string> { "schema-v2", "sha256" }
        });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        using var createDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync());
        var data = createDoc.RootElement.GetProperty("data");
        var articleId = data.GetProperty("id").GetGuid();
        var sha1 = data.GetProperty("contentSha256").GetString()!;
        var token1 = data.GetProperty("concurrencyToken").GetGuid();
        var blocks1 = data.GetProperty("blocks");

        Assert.Equal(64, sha1.Length);
        Assert.NotEqual(Guid.Empty, token1);
        Assert.Equal(3, blocks1.GetArrayLength());
        Assert.Equal("heading", blocks1[0].GetProperty("blockType").GetString());
        Assert.Equal("paragraph", blocks1[1].GetProperty("blockType").GetString());
        Assert.Equal("code:mermaid", blocks1[2].GetProperty("blockType").GetString());

        // 2. Verify GET /bundle returns ContentSha256 & Blocks
        var bundleResp = await _client.GetAsync($"/api/v1/articles/{articleId}/bundle");
        Assert.Equal(HttpStatusCode.OK, bundleResp.StatusCode);
        using var bundleDoc = JsonDocument.Parse(await bundleResp.Content.ReadAsStringAsync());
        var bundleData = bundleDoc.RootElement.GetProperty("data");
        Assert.Equal(sha1, bundleData.GetProperty("contentSha256").GetString());
        Assert.Equal(3, bundleData.GetProperty("blocks").GetArrayLength());

        // 3. Valid Update with current ConcurrencyToken -> 200 OK & rotated token
        var updateResp = await SendJsonAsync(HttpMethod.Put, $"/api/v1/articles/{articleId}", presenterToken, new ArticleUpdateDto
        {
            CategoryId = CleanArchCategoryId,
            Title = $"Schema v2 Article Updated {unique}",
            Slug = $"schema-v2-{unique}",
            Summary = "Updated summary",
            MarkdownContent = "# Tổng Quan\n\nĐoạn văn đã cập nhật.\n\n$$a^2 + b^2 = c^2$$",
            Status = ArticleStatus.Published,
            Tags = new List<string> { "schema-v2", "updated" },
            ConcurrencyToken = token1
        });
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);
        using var updateDoc = JsonDocument.Parse(await updateResp.Content.ReadAsStringAsync());
        var updatedData = updateDoc.RootElement.GetProperty("data");
        var token2 = updatedData.GetProperty("concurrencyToken").GetGuid();
        var sha2 = updatedData.GetProperty("contentSha256").GetString()!;
        Assert.NotEqual(token1, token2);
        Assert.NotEqual(sha1, sha2);
        Assert.Equal("math", updatedData.GetProperty("blocks")[2].GetProperty("blockType").GetString());

        // 4. Stale ConcurrencyToken Update -> 409 Conflict RFC 7807 ProblemDetails
        var staleResp = await SendJsonAsync(HttpMethod.Put, $"/api/v1/articles/{articleId}", presenterToken, new ArticleUpdateDto
        {
            CategoryId = CleanArchCategoryId,
            Title = $"Stale Overwrite {unique}",
            Slug = $"schema-v2-{unique}",
            Summary = "Should fail concurrency",
            MarkdownContent = "# Stale",
            Status = ArticleStatus.Published,
            ConcurrencyToken = token1
        });
        Assert.Equal(HttpStatusCode.Conflict, staleResp.StatusCode);
        using var conflictDoc = JsonDocument.Parse(await staleResp.Content.ReadAsStringAsync());
        Assert.Equal(409, conflictDoc.RootElement.GetProperty("status").GetInt32());
    }

    [Fact]
    public async Task SessionsController_LifecycleSpotlightAndPermissions_WorkEndToEnd()
    {
        var hostToken = await LoginAsync("admin_demo", "Admin@123456");
        var presenterToken = await LoginAsync("presenter_demo", "Presenter@123456");
        var audienceToken = await LoginAsync("user_demo", "User@123456");

        // 1. Seeded sessions visible publicly
        var listResp = await _client.GetAsync("/api/v1/sessions?activeOnly=true");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);

        var detailResp = await _client.GetAsync("/api/v1/sessions/NET801");
        Assert.Equal(HttpStatusCode.OK, detailResp.StatusCode);
        using var net801Doc = JsonDocument.Parse(await detailResp.Content.ReadAsStringAsync());
        var net801 = net801Doc.RootElement.GetProperty("data");
        Assert.True(net801.GetProperty("isSpotlightActive").GetBoolean());
        Assert.True(net801.GetProperty("participants").GetArrayLength() >= 2);

        // 2. Any authenticated user (Audience) can now open a classroom with auto-generated passcode -> 201 Created
        var audRoom = $"AU{Guid.NewGuid().ToString("N")[..5].ToUpperInvariant()}";
        var audCreate = await SendJsonAsync(HttpMethod.Post, "/api/v1/sessions", audienceToken, new ClassroomSessionCreateDto
        {
            RoomCode = audRoom,
            Title = "Audience Study Room"
        });
        Assert.Equal(HttpStatusCode.Created, audCreate.StatusCode);

        // 3. Host creates session linked to multiple seeded articles (no passcode, host approval)
        var article1Id = Guid.Parse("11111111-aaaa-c111-a001-111111111111");
        var article2Id = Guid.Parse("55555555-aaaa-c111-a005-555555555555");
        var uniqueRoom = $"RM{Guid.NewGuid().ToString("N")[..5].ToUpperInvariant()}";
        var createResp = await SendJsonAsync(HttpMethod.Post, "/api/v1/sessions", hostToken, new ClassroomSessionCreateDto
        {
            ArticleIds = new List<Guid> { article1Id },
            RoomCode = uniqueRoom,
            Title = "Phase 16 Spotlight Test Room",
            StartImmediately = true
        });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        using var createdRoomDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync());
        Assert.False(createdRoomDoc.RootElement.GetProperty("data").GetProperty("hasPassword").GetBoolean());
        Assert.True(createdRoomDoc.RootElement.GetProperty("data").GetProperty("requiresHostApproval").GetBoolean());
        Assert.Equal(1, createdRoomDoc.RootElement.GetProperty("data").GetProperty("articles").GetArrayLength());

        // 4. Audience requests entry -> AdmissionStatus = Pending, CanInteract = false
        var joinResp = await SendJsonAsync(HttpMethod.Post, $"/api/v1/sessions/{uniqueRoom}/join", audienceToken, new JoinClassroomRequestDto());
        Assert.Equal(HttpStatusCode.OK, joinResp.StatusCode);
        using var joinDoc = JsonDocument.Parse(await joinResp.Content.ReadAsStringAsync());
        Assert.False(joinDoc.RootElement.GetProperty("data").GetProperty("canInteract").GetBoolean());
        Assert.Equal("Pending", joinDoc.RootElement.GetProperty("data").GetProperty("admissionStatusName").GetString());

        // 4b. Host approves Audience -> AdmissionStatus = Approved
        var approveResp = await SendJsonAsync(HttpMethod.Post, $"/api/v1/sessions/{uniqueRoom}/participants/admission", hostToken, new RespondAdmissionDto
        {
            UserId = AudienceUserId,
            Approve = true
        });
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
        using var approveDoc = JsonDocument.Parse(await approveResp.Content.ReadAsStringAsync());
        Assert.Equal("Approved", approveDoc.RootElement.GetProperty("data").GetProperty("admissionStatusName").GetString());

        // 4c. Add a second article live into classroom & switch active article -> 200 OK
        var addArticleResp = await SendJsonAsync(HttpMethod.Post, $"/api/v1/sessions/{uniqueRoom}/articles", hostToken, new AddClassroomArticleDto
        {
            ArticleId = article2Id,
            MakeActive = false
        });
        Assert.Equal(HttpStatusCode.OK, addArticleResp.StatusCode);
        using var addArticleDoc = JsonDocument.Parse(await addArticleResp.Content.ReadAsStringAsync());
        Assert.Equal(2, addArticleDoc.RootElement.GetProperty("data").GetProperty("articles").GetArrayLength());

        var switchArticleResp = await SendJsonAsync(HttpMethod.Put, $"/api/v1/sessions/{uniqueRoom}/articles/active", hostToken, new SetActiveClassroomArticleDto
        {
            ArticleId = article2Id
        });
        Assert.Equal(HttpStatusCode.OK, switchArticleResp.StatusCode);
        using var switchDoc = JsonDocument.Parse(await switchArticleResp.Content.ReadAsStringAsync());
        Assert.Equal(article2Id, switchDoc.RootElement.GetProperty("data").GetProperty("articleId").GetGuid());

        // 5. Another Presenter (not session Host) cannot toggle Spotlight -> 403 Forbidden
        var nonHostSpotlight = await SendJsonAsync(HttpMethod.Put, $"/api/v1/sessions/{uniqueRoom}/spotlight", presenterToken, new SpotlightUpdateDto
        {
            IsSpotlightActive = true,
            ActiveBlockId = "blk_heading_001"
        });
        Assert.Equal(HttpStatusCode.Forbidden, nonHostSpotlight.StatusCode);

        // 6. Session Host enables Spotlight & grants 60s interaction to Audience -> 200 OK
        var spotlightResp = await SendJsonAsync(HttpMethod.Put, $"/api/v1/sessions/{uniqueRoom}/spotlight", hostToken, new SpotlightUpdateDto
        {
            IsSpotlightActive = true,
            ActiveBlockId = "blk_code_mermaid_003"
        });
        Assert.Equal(HttpStatusCode.OK, spotlightResp.StatusCode);
        using var spotDoc = JsonDocument.Parse(await spotlightResp.Content.ReadAsStringAsync());
        Assert.True(spotDoc.RootElement.GetProperty("data").GetProperty("isSpotlightActive").GetBoolean());
        Assert.Equal("blk_code_mermaid_003", spotDoc.RootElement.GetProperty("data").GetProperty("activeBlockId").GetString());

        var grantResp = await SendJsonAsync(HttpMethod.Post, $"/api/v1/sessions/{uniqueRoom}/participants/interaction", hostToken, new GrantInteractionDto
        {
            UserId = AudienceUserId,
            CanInteract = true,
            DurationSeconds = 60
        });
        Assert.Equal(HttpStatusCode.OK, grantResp.StatusCode);
        using var grantDoc = JsonDocument.Parse(await grantResp.Content.ReadAsStringAsync());
        Assert.True(grantDoc.RootElement.GetProperty("data").GetProperty("canInteract").GetBoolean());

        // 7. End Session -> Status Completed
        using var endReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/sessions/{uniqueRoom}/end");
        endReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", hostToken);
        var endResp = await _client.SendAsync(endReq);
        Assert.Equal(HttpStatusCode.OK, endResp.StatusCode);
        using var endDoc = JsonDocument.Parse(await endResp.Content.ReadAsStringAsync());
        Assert.Equal("Completed", endDoc.RootElement.GetProperty("data").GetProperty("statusName").GetString());
    }

    [Fact]
    public async Task ScalarAndSwaggerEndpoints_BothServeOpenApiInDevelopment()
    {
        var swaggerJson = await _client.GetAsync("/swagger/v1/swagger.json");
        Assert.Equal(HttpStatusCode.OK, swaggerJson.StatusCode);

        var scalarUi = await _client.GetAsync("/scalar/v1");
        Assert.Equal(HttpStatusCode.OK, scalarUi.StatusCode);
        var html = await scalarUi.Content.ReadAsStringAsync();
        Assert.Contains("scalar", html, StringComparison.OrdinalIgnoreCase);
    }

    private async Task<string> LoginAsync(string username, string password)
    {
        var resp = await SendJsonAsync(HttpMethod.Post, "/api/v1/auth/login", null, new LoginRequestDto
        {
            Username = username,
            Password = password
        });
        resp.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
    }

    private Task<HttpResponseMessage> SendJsonAsync<T>(HttpMethod method, string url, string? token, T payload)
    {
        var req = new HttpRequestMessage(method, url)
        {
            Content = JsonContent.Create(payload)
        };
        if (!string.IsNullOrWhiteSpace(token))
        {
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return _client.SendAsync(req);
    }
}
