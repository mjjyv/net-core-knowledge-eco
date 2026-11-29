using System.Security.Cryptography;
using Ecosystem.Application.Interfaces;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.Infrastructure.Data.Seed;

public static class UserPaginationDemoSeeder
{
    private const string UsernamePrefix = "demo_pg_";
    private const string EmailSuffix = "@pagination.example.test";

    private static readonly string[] Families =
        ["Nguyễn", "Trần", "Lê", "Phạm", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Vũ"];

    private static readonly (string Name, string Key)[] GivenNames =
    [
        ("Minh Anh", "anh"), ("Hải Nam", "nam"), ("Khánh Linh", "linh"), ("Đức Huy", "huy"),
        ("Thu Hà", "ha"), ("Quang Minh", "minh"), ("Thanh Mai", "mai"), ("Hoàng Phúc", "phuc"),
        ("Bảo Ngọc", "ngoc"), ("Gia Bảo", "bao")
    ];

    public static async Task SeedAsync(ApplicationDbContext db, IPasswordHasher passwordHasher)
    {
        if (!db.Database.IsSqlite())
        {
            throw new InvalidOperationException("Lệnh tạo tài khoản mẫu chỉ hỗ trợ SQLite.");
        }

        var connection = new SqliteConnectionStringBuilder(db.Database.GetConnectionString())
        {
            Mode = SqliteOpenMode.ReadWrite,
            ForeignKeys = true
        };
        db.Database.SetConnectionString(connection.ToString());
        if ((await db.Database.GetPendingMigrationsAsync()).Any())
        {
            throw new InvalidOperationException("SQLite chưa có đủ migration. Hãy chọn DB phát triển đã cập nhật schema.");
        }

        var demos = BuildDemoUsers();
        var ids = demos.Select(u => u.Id).ToArray();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var users = db.Users.IgnoreQueryFilters();
        var before = await users.CountAsync();
        var existing = await users
            .Where(u => ids.Contains(u.Id) || u.Username.ToLower().StartsWith(UsernamePrefix)
                || u.Email.ToLower().EndsWith(EmailSuffix))
            .Select(u => new { u.Id, u.Username, u.Email })
            .ToListAsync();

        var created = new List<User>();
        foreach (var demo in demos)
        {
            var matches = existing.Where(u => u.Id == demo.Id
                || string.Equals(u.Username, demo.Username, StringComparison.OrdinalIgnoreCase)
                || string.Equals(u.Email, demo.Email, StringComparison.OrdinalIgnoreCase)).ToList();
            if (matches.Count != 0)
            {
                if (matches.Count != 1 || matches[0].Id != demo.Id
                    || matches[0].Username != demo.Username || matches[0].Email != demo.Email)
                {
                    throw new InvalidOperationException($"Trùng định danh tài khoản mẫu: {demo.Username}. Không có tài khoản nào được ghi.");
                }
                continue;
            }

            demo.PasswordHash = passwordHasher.HashPassword(Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
            created.Add(demo);
        }

        db.Users.AddRange(created);
        await db.SaveChangesAsync();
        var after = await users.CountAsync();
        await transaction.CommitAsync();
        Console.WriteLine($"User rows: before={before}, inserted={created.Count}, after={after}");
    }

    private static List<User> BuildDemoUsers()
    {
        var users = new List<User>();
        var now = DateTime.UtcNow;
        foreach (var family in Families)
        {
            foreach (var given in GivenNames)
            {
                var index = users.Count + 1;
                var username = $"{UsernamePrefix}{given.Key}{index:D3}";
                users.Add(new User
                {
                    Id = Guid.Parse($"b97e6adc-6e3d-4b27-8c42-{index:D12}"),
                    Username = username,
                    Email = username + EmailSuffix,
                    FullName = $"{family} {given.Name}",
                    Role = UserRole.Audience,
                    IsActive = index % 10 != 0,
                    CreatedAt = now.AddDays(-((index - 1) / 5))
                });
            }
        }

        return users;
    }
}
