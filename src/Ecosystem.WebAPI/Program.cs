using Ecosystem.Application.Common;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Common;
using Ecosystem.Infrastructure.Data;
using Ecosystem.Infrastructure.Data.Seed;
using Ecosystem.Infrastructure.Extensions;
using Ecosystem.WebAPI.Extensions;
using Ecosystem.WebAPI.Hubs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

const string seedPaginationFlag = "--seed-pagination-articles";
const string seedUsersFlag = "--seed-pagination-users";
const string redistributeFlag = "--redistribute-demo-article-authors";
const string forceRedistributeFlag = "--force-demo-article-authors";
var seedPaginationArticles = args.Contains(seedPaginationFlag, StringComparer.Ordinal);
var seedPaginationUsers = args.Contains(seedUsersFlag, StringComparer.Ordinal);
var redistributeDemoAuthors = args.Contains(redistributeFlag, StringComparer.Ordinal);
var forceRedistribute = args.Contains(forceRedistributeFlag, StringComparer.Ordinal);
if (new[] { seedPaginationArticles, seedPaginationUsers, redistributeDemoAuthors }.Count(value => value) > 1
    || (forceRedistribute && !redistributeDemoAuthors))
{
    throw new ArgumentException("Chỉ chạy một lệnh seed mỗi lần.");
}

var builder = WebApplication.CreateBuilder(args.Where(arg =>
    arg != seedPaginationFlag && arg != seedUsersFlag && arg != redistributeFlag && arg != forceRedistributeFlag).ToArray());

if (seedPaginationArticles || seedPaginationUsers || redistributeDemoAuthors)
{
    builder.Services.AddInfrastructureServices(builder.Configuration);
    await using var seedApp = builder.Build();
    await using var scope = seedApp.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    if (redistributeDemoAuthors)
    {
        await DemoArticleAuthorRedistributor.RunAsync(db, forceRedistribute);
    }
    else if (seedPaginationUsers)
    {
        await UserPaginationDemoSeeder.SeedAsync(db, scope.ServiceProvider.GetRequiredService<IPasswordHasher>());
    }
    else
    {
        await ArticlePaginationDemoSeeder.SeedAsync(db);
    }
    return;
}

// 1. Đăng ký Services & Options Pattern vào DI Container
builder.Services.AddControllers();
builder.Services.AddConfigurationAndOptions(builder.Configuration);
builder.Services.AddCorsPolicy(builder.Configuration);
builder.Services.AddProductionOptimizations();
builder.Services.AddSwaggerDocumentation();
builder.Services.AddApplicationServices();
builder.Services.AddLifetimeDemonstrationServices();
builder.Services.AddInfrastructureServices(builder.Configuration);
builder.Services.AddJwtAuthentication(builder.Configuration);
builder.Services.AddRealtimeServices();
builder.Services.AddIngestionServices();

var app = builder.Build();


var features = app.Services.GetRequiredService<IOptions<EcosystemFeaturesOptions>>().Value;

// 2. Cấu hình HTTP Request Pipeline (Middleware Architecture)
app.UseCustomMiddlewares();
app.UseResponseCompression();

// Đảm bảo thư mục wwwroot tồn tại và kích hoạt phục vụ tệp tĩnh (Buổi 10)
Directory.CreateDirectory(Path.Combine(app.Environment.ContentRootPath, "wwwroot"));
app.UseStaticFiles();

if (app.Environment.IsDevelopment() && features.EnableSwagger)
{
    app.UseSwaggerDocumentation();
}
else if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

if (app.Environment.IsDevelopment() || features.EnableAutoMigration)
{
    // Tự động áp dụng Migrations và Seed Data ban đầu (Bài tập 4 & 5 - Buổi 5)
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    try
    {
        await dbContext.Database.MigrateAsync();
        await DatabaseSeeder.SeedInitialDataAsync(dbContext);
    }
    catch (Exception ex)
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "Lỗi khi tự động chạy Migration hoặc Seed Data.");
    }
}

app.UseHttpsRedirection();

// CORS phải đứng trước UseAuthentication & UseAuthorization để xử lý Preflight OPTIONS (Buổi 13)
app.UseCors(CorsOptions.PolicyName);

// Thứ tự Middleware bắt buộc: Authentication phải đứng trước Authorization (Buổi 8)
app.UseAuthentication();
app.UseAuthorization();

// 3. Map Endpoints, Controllers & SignalR Hubs
app.MapControllers();
app.MapHub<CollaborationHub>("/hubs/collaboration");
app.MapHub<ClassroomHub>("/hubs/classroom");

// Endpoint kiểm tra sức khỏe hệ thống (Health Check)
app.MapGet("/health", () => Results.Ok(ApiResponse<object>.Ok(new
{
    status = "Healthy",
    service = "TheEcosystem.WebAPI",
    phase = "Phase 17B: Background YouTube Ingestion & Export ZIP Fallback",
    environment = app.Environment.EnvironmentName,
    serverTimeUtc = DateTime.UtcNow
}, "Hệ thống đang hoạt động bình thường.")))
.AllowAnonymous();

app.Run();

/// <summary>
/// Partial class công khai phục vụ WebApplicationFactory&lt;Program&gt; trong Integration Testing.
/// </summary>
public partial class Program
{
}
