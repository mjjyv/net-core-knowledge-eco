using Ecosystem.Application.Common;
using Ecosystem.Domain.Common;
using Ecosystem.Infrastructure.Data;
using Ecosystem.Infrastructure.Data.Seed;
using Ecosystem.Infrastructure.Extensions;
using Ecosystem.WebAPI.BackgroundServices;
using Ecosystem.WebAPI.Extensions;
using Ecosystem.WebAPI.Hubs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// 1. Đăng ký Services & Options Pattern vào DI Container
builder.Services.AddControllers();
builder.Services.AddConfigurationAndOptions(builder.Configuration);
builder.Services.AddCorsPolicy(builder.Configuration);
builder.Services.AddProductionOptimizations();
builder.Services.AddSwaggerDocumentation();
builder.Services.AddApplicationServices();
builder.Services.AddLifetimeDemonstrationServices();
builder.Services.AddInfrastructureServices(builder.Configuration);
builder.Services.AddJwtAuthentication(builder.Configuration, builder.Environment);
builder.Services.AddSecurityHardeningServices(builder.Configuration);
builder.Services.AddRealtimeServices();
builder.Services.AddIngestionServices();
builder.Services.AddMemoryCache();
builder.Services.AddHostedService<ClassroomSessionSweeperService>();

var app = builder.Build();

// Chế độ CLI tiện ích: nạp 500 bài viết mẫu theo hệ thống phân loại docs/topic.txt rồi thoát an toàn
if (args.Any(a => string.Equals(a, "--seed-catalog-500", StringComparison.OrdinalIgnoreCase)))
{
    using var seedScope = app.Services.CreateScope();
    var seedDb = seedScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    await seedDb.Database.MigrateAsync();
    var summary = await KnowledgeCatalogSeeder.SeedCatalog500Async(seedDb);
    Console.WriteLine(
        $"[SeedCatalog500] Hoàn tất: +{summary.TopicsAdded} Topics, +{summary.AspectsAdded} Aspects, " +
        $"+{summary.CategoriesAdded} Categories, +{summary.ArticlesAdded} Articles " +
        $"(Tổng bài viết catalog: {summary.TotalCatalogArticles}).");
    return;
}

var features = app.Services.GetRequiredService<IOptions<EcosystemFeaturesOptions>>().Value;

// 2. Cấu hình HTTP Request Pipeline (Middleware Architecture)
app.UseForwardedHeaders();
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

app.UseRouting();

// CORS phải đứng trước UseAuthentication & UseAuthorization để xử lý Preflight OPTIONS (Buổi 13)
app.UseCors(CorsOptions.PolicyName);
app.UseRateLimiter();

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
    phase = "Phase 23+: Web-Only MVP & Full-Stack Expansion",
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
