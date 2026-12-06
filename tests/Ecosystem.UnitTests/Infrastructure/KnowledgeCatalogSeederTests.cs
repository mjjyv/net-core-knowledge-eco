using Ecosystem.Domain.Enums;
using Ecosystem.Infrastructure.Data;
using Ecosystem.Infrastructure.Data.Seed;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.UnitTests.Infrastructure;

/// <summary>
/// Kiểm thử bộ nạp dữ liệu mẫu 500 bài viết theo hệ thống phân loại 7 Topic / 38 Aspect (docs/topic.txt).
/// </summary>
public class KnowledgeCatalogSeederTests
{
    private static (SqliteConnection Connection, ApplicationDbContext Context) CreateSqliteInMemoryContext()
    {
        var connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(connection)
            .Options;

        var context = new ApplicationDbContext(options);
        context.Database.EnsureCreated();
        return (connection, context);
    }

    [Fact]
    public async Task SeedCatalog500Async_ShouldSeed7Topics38Aspects76CategoriesAnd500BalancedArticles_Idempotently()
    {
        var (connection, context) = CreateSqliteInMemoryContext();
        await using var _ = connection;
        await using var __ = context;

        // Act 1: Chạy lần đầu
        var firstRun = await KnowledgeCatalogSeeder.SeedCatalog500Async(context);

        Assert.Equal(7, firstRun.TopicsAdded);
        Assert.Equal(38, firstRun.AspectsAdded);
        Assert.Equal(76, firstRun.CategoriesAdded);
        Assert.Equal(500, firstRun.ArticlesAdded);
        Assert.Equal(500, firstRun.TotalCatalogArticles);

        var catalogArticles = await context.Articles
            .Include(a => a.Category)
            .ThenInclude(c => c.Aspect)
            .Where(a => a.Slug.StartsWith("kb-"))
            .ToListAsync();

        Assert.Equal(500, catalogArticles.Count);
        Assert.Equal(500, catalogArticles.Select(a => a.Title).Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(500, catalogArticles.Select(a => a.Slug).Distinct(StringComparer.OrdinalIgnoreCase).Count());
        Assert.All(catalogArticles, a =>
        {
            Assert.Equal(ArticleStatus.Published, a.Status);
            Assert.False(string.IsNullOrWhiteSpace(a.ContentSha256));
            Assert.NotEqual(Guid.Empty, a.ConcurrencyToken);
        });

        // Kiểm tra phân bổ đều trên 38 Aspect (500 = 38 * 13 + 6 => 6 Aspect có 14 bài, 32 Aspect có 13 bài)
        var countsByAspect = catalogArticles
            .GroupBy(a => a.Category.AspectId)
            .Select(g => g.Count())
            .ToList();

        Assert.Equal(38, countsByAspect.Count);
        Assert.Equal(13, countsByAspect.Min());
        Assert.Equal(14, countsByAspect.Max());
        Assert.Equal(6, countsByAspect.Count(c => c == 14));
        Assert.Equal(32, countsByAspect.Count(c => c == 13));

        // Act 2: Chạy lại lần 2 phải idempotent hoàn toàn
        var secondRun = await KnowledgeCatalogSeeder.SeedCatalog500Async(context);

        Assert.Equal(0, secondRun.TopicsAdded);
        Assert.Equal(0, secondRun.AspectsAdded);
        Assert.Equal(0, secondRun.CategoriesAdded);
        Assert.Equal(0, secondRun.ArticlesAdded);
        Assert.Equal(500, secondRun.TotalCatalogArticles);
    }
}
