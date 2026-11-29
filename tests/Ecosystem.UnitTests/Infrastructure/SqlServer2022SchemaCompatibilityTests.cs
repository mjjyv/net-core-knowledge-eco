using Ecosystem.Infrastructure.Data;
using Ecosystem.Infrastructure.Data.Seed;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.UnitTests.Infrastructure;

public class SqlServer2022SchemaCompatibilityTests
{
    [Fact]
    public void GenerateCreateScript_ForSqlServer2022_ProducesValidTSqlForSchemaV2()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlServer("Server=localhost,1433;Database=TheEcosystemTest;User Id=sa;Password=Strong_Pass_2026!;TrustServerCertificate=True;")
            .Options;

        using var context = new ApplicationDbContext(options);
        var ddl = context.Database.GenerateCreateScript();

        Assert.False(string.IsNullOrWhiteSpace(ddl));

        // 1. Toàn bộ 10 bảng Schema v2 hiện diện với cú pháp T-SQL chuẩn
        var expectedTables = new[]
        {
            "[Topics]",
            "[Aspects]",
            "[Categories]",
            "[Articles]",
            "[ArticleBlocks]",
            "[Users]",
            "[RefreshTokens]",
            "[ClassroomSessions]",
            "[SessionParticipants]",
            "[Students]"
        };

        foreach (var table in expectedTables)
        {
            Assert.Contains($"CREATE TABLE {table}", ddl);
        }

        // 2. Các cột & kiểu dữ liệu trọng yếu của Schema v2 (Phase 16)
        Assert.Contains("[ConcurrencyToken] uniqueidentifier NOT NULL", ddl);
        Assert.Contains("[ContentSha256] nvarchar(64) NOT NULL", ddl);
        Assert.Contains("[IX_ArticleBlocks_ArticleId_BlockId]", ddl);
        Assert.Contains("[IX_SessionParticipants_SessionId_UserId]", ddl);
        Assert.Contains("[IX_ClassroomSessions_RoomCode]", ddl);

        // 3. Không rò rỉ cú pháp đặc thù của SQLite vào script SQL Server
        Assert.DoesNotContain("AUTOINCREMENT", ddl, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task OptionalLiveSqlServer2022_MigrateAndSeed_WhenConnectionProvided()
    {
        var connStr = Environment.GetEnvironmentVariable("SQLSERVER_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connStr))
        {
            // Bỏ qua an toàn trên máy trạm không có Docker/SQL Server daemon; kích hoạt tự động trên CI có SQLSERVER_TEST_CONNECTION
            return;
        }

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlServer(connStr)
            .Options;

        await using var context = new ApplicationDbContext(options);
        await context.Database.EnsureDeletedAsync();
        await context.Database.MigrateAsync();
        await DatabaseSeeder.SeedInitialDataAsync(context);

        Assert.True(await context.Topics.CountAsync() > 0);
        Assert.True(await context.Articles.CountAsync() > 0);
        Assert.True(await context.ClassroomSessions.CountAsync() > 0);
    }
}
