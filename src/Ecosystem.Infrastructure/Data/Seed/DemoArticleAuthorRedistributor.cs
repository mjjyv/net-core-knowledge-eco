using Ecosystem.Application.Mappers;
using Ecosystem.Domain.Enums;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.Infrastructure.Data.Seed;

public static class DemoArticleAuthorRedistributor
{
    private const string Prefix = "demo-pagination-v1-";
    private const string Tag = "demo-pagination-v1";
    private const int ArticleCount = 100;
    private const int AuthorCount = 30;

    public static async Task RunAsync(ApplicationDbContext db, bool force)
    {
        if (!db.Database.IsSqlite())
        {
            throw new InvalidOperationException("Lệnh phân bổ tác giả chỉ hỗ trợ SQLite.");
        }

        var connection = new SqliteConnectionStringBuilder(db.Database.GetConnectionString())
        {
            Mode = SqliteOpenMode.ReadWrite,
            ForeignKeys = true
        };
        db.Database.SetConnectionString(connection.ToString());
        if ((await db.Database.GetPendingMigrationsAsync()).Any())
        {
            throw new InvalidOperationException("SQLite chưa có đủ schema.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync();
        var articles = await db.Articles.IgnoreQueryFilters().AsNoTracking()
            .Where(a => a.Slug.StartsWith(Prefix))
            .Select(a => new { a.Id, a.Slug, a.TagsJson, a.IsDeleted, a.AuthorId })
            .ToListAsync();
        if (articles.Count != ArticleCount || articles.Any(a => a.IsDeleted
            || !a.Slug.StartsWith(Prefix, StringComparison.Ordinal)
            || !ArticleMappingExtensions.ParseTags(a.TagsJson).Contains(Tag, StringComparer.Ordinal)))
        {
            throw new InvalidOperationException("Cần đúng 100 bài đang hiển thị với cả slug prefix và tag demo.");
        }

        var previousAuthorCount = articles.Select(a => a.AuthorId).Distinct().Count();
        if (!force && previousAuthorCount == AuthorCount)
        {
            Console.WriteLine("Đã có 30 tác giả cho 100 bài demo. Không cập nhật.");
            return;
        }
        if (!force && previousAuthorCount != 1)
        {
            throw new InvalidOperationException("Dữ liệu đã có một phân bổ khác. Kiểm tra trước khi dùng cờ phân bổ lại.");
        }

        var authors = await db.Users.AsNoTracking()
            .Where(u => u.IsActive && u.Role == UserRole.Audience
                && u.Username.StartsWith("demo_pg_") && u.Email.EndsWith("@pagination.example.test"))
            .OrderBy(u => u.Id)
            .Take(AuthorCount)
            .Select(u => new { u.Id, u.Username })
            .ToArrayAsync();
        if (authors.Length != AuthorCount)
        {
            throw new InvalidOperationException("Không đủ 30 tài khoản Audience demo đang hoạt động.");
        }

        var articleIds = articles.Select(a => a.Id).ToArray();
        Random.Shared.Shuffle(articleIds);
        Random.Shared.Shuffle(authors);

        var offset = 0;
        var updated = 0;
        var allocations = new List<(Guid UserId, string Username, int Count)>();
        foreach (var author in authors)
        {
            var count = ArticleCount / AuthorCount + (allocations.Count < ArticleCount % AuthorCount ? 1 : 0);
            var ids = articleIds.AsSpan(offset, count).ToArray();
            // ExecuteUpdate updates only AuthorId and leaves the audit timestamp unchanged.
            var affected = await db.Articles.Where(a => ids.Contains(a.Id))
                .ExecuteUpdateAsync(setters => setters.SetProperty(a => a.AuthorId, author.Id));
            if (affected != count)
            {
                throw new InvalidOperationException("Số bài cập nhật khác dự kiến. Giao dịch sẽ được hoàn tác.");
            }

            updated += affected;
            offset += count;
            allocations.Add((author.Id, author.Username, count));
        }

        await transaction.CommitAsync();
        Console.WriteLine($"Updated={updated}; Authors={allocations.Count}");
        foreach (var allocation in allocations.OrderBy(a => a.Username, StringComparer.Ordinal))
        {
            Console.WriteLine($"{allocation.UserId:D}|{allocation.Username}|{allocation.Count}");
        }
    }
}
