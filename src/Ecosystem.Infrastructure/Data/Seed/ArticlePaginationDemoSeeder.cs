using Ecosystem.Application.Common;
using Ecosystem.Application.Mappers;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.Infrastructure.Data.Seed;

public static class ArticlePaginationDemoSeeder
{
    private const string Tag = "demo-pagination-v1";
    private const string Prefix = "demo-pagination-v1-";

    // Each subject provides concrete material for five independent practice articles.
    private static readonly (string Key, string Subject, string Task, string Check)[] Subjects =
    [
        ("di", "Dependency Injection", "đăng ký repository và DbContext cùng vòng đời scoped", "hai request không dùng chung change tracker"),
        ("routing", "Routing ASP.NET Core", "đặt ràng buộc GUID cho route chi tiết", "GUID sai định dạng không được xử lý như một tài nguyên hợp lệ"),
        ("validation", "Validation DTO", "đặt quy tắc bắt buộc cho tiêu đề và nội dung", "response 400 nêu được tên trường cần sửa"),
        ("logging", "Structured Logging", "ghi request ID và thời gian xử lý bằng thuộc tính log", "có thể nối các log cùng request mà không lưu thông tin bí mật"),
        ("jwt", "Vai trò trong JWT", "áp policy theo vai trò cho thao tác xuất bản", "JWT hợp lệ nhưng thiếu quyền nhận 403"),
        ("options", "Options Pattern", "bind và validate giới hạn dung lượng tệp lúc startup", "giá trị âm được phát hiện trước khi nhận request"),
        ("linq", "LINQ và EF Core", "chiếu truy vấn danh sách sang DTO chỉ chứa trường cần hiển thị", "SQL không đọc toàn bộ nội dung Markdown"),
        ("pagination", "Phân trang dữ liệu", "xếp theo ngày tạo và dùng ID làm khóa phụ", "hai trang không trùng dù nhiều bài có cùng ngày tạo"),
        ("index", "Chỉ mục cơ sở dữ liệu", "xem kế hoạch truy vấn cho bộ lọc theo chuyên mục", "database dùng chỉ mục phù hợp với truy vấn thường gặp"),
        ("soft-delete", "Xóa mềm", "đánh dấu bản ghi đã xóa và áp query filter mặc định", "API công khai không trả bài đã bị xóa"),
        ("concurrency", "Cập nhật đồng thời", "gửi phiên bản đã đọc khi lưu một bài viết", "phiên chỉnh sửa cũ không ghi đè thay đổi mới"),
        ("transaction", "Giao dịch dữ liệu", "lưu một bài và các block Markdown cùng đơn vị công việc", "lỗi ở block khiến toàn bộ lần lưu được hoàn tác"),
        ("sqlite", "SQLite khi phát triển", "đặt đường dẫn tuyệt đối cho database thử nghiệm", "API và công cụ kiểm tra cùng mở đúng một tệp"),
        ("signalr", "Phòng học SignalR", "đăng ký sự kiện phòng và xử lý kết nối lại", "tham gia lại phòng sau khi mạng phục hồi"),
        ("msgpack", "MessagePack", "đồng nhất giao thức giữa client và hub", "frame nhị phân được giải mã đúng kiểu dữ liệu"),
        ("yjs", "Đồng bộ văn bản Yjs", "trao đổi state vector giữa hai bản sao ghi chú", "hai bản sao hội tụ sau khi chỉnh sửa ngoại tuyến"),
        ("indexeddb", "IndexedDB", "lưu ghi chú theo khóa và lập chỉ mục thời gian cập nhật", "ghi chú vẫn có sau khi tải lại trang"),
        ("markdown", "Markdown có cấu trúc", "tách tiêu đề, đoạn và mã nguồn thành block", "mỗi block có thứ tự ổn định khi hiển thị"),
        ("upload", "Kiểm tra tệp đính kèm", "đối chiếu định dạng và giới hạn trước khi ghi tệp", "tệp hợp lệ có checksum và tệp sai bị từ chối"),
        ("e2e", "Kiểm thử luồng đọc", "kiểm tra từ thư viện đến trang bài viết qua trình duyệt", "bộ lọc được giữ khi chuyển trang và bài mở đúng slug")
    ];

    private static readonly (string Key, string Title, string Heading, string Guidance)[] Formats =
    [
        ("setup", "Thiết lập", "Chuẩn bị môi trường", "Dùng dữ liệu thử riêng. Ghi lại cấu hình ban đầu và thay đổi một thiết lập mỗi lần để dễ đối chiếu."),
        ("practice", "Thực hành", "Thao tác từng bước", "Chuẩn bị một trường hợp hợp lệ và một trường hợp biên. Chạy cả hai sau mỗi bước triển khai."),
        ("review", "Rà soát", "Tiêu chí review", "Đọc từ điểm gọi đến nơi dữ liệu được xử lý. Ghi rõ thành phần nào kiểm tra đầu vào và thành phần nào lưu kết quả."),
        ("diagnose", "Chẩn đoán", "Khoanh vùng lỗi", "Ghi lại kết quả mong đợi rồi so với dữ liệu quan sát. Kiểm tra log của đúng request trước khi đổi cấu hình."),
        ("verify", "Kiểm thử", "Điều kiện nghiệm thu", "Chuẩn bị dữ liệu cố định, đo kết quả trước và sau, rồi lặp lại ca kiểm thử để phát hiện hành vi không ổn định.")
    ];

    public static async Task SeedAsync(ApplicationDbContext db)
    {
        if (!db.Database.IsSqlite())
        {
            throw new InvalidOperationException("Lệnh tạo bài mẫu chỉ hỗ trợ SQLite.");
        }

        // ReadWrite requires an existing file. This command never creates or migrates a DB.
        var connection = new SqliteConnectionStringBuilder(db.Database.GetConnectionString())
        {
            Mode = SqliteOpenMode.ReadWrite,
            ForeignKeys = true
        };
        db.Database.SetConnectionString(connection.ToString());
        if ((await db.Database.GetPendingMigrationsAsync()).Any())
        {
            throw new InvalidOperationException("SQLite chưa có đủ migration. Hãy chọn một DB phát triển đã cập nhật schema.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync();
        var before = await db.Articles.IgnoreQueryFilters().CountAsync();
        var existing = await db.Articles.IgnoreQueryFilters()
            .Where(a => a.Slug.StartsWith(Prefix))
            .Select(a => new { a.Slug, a.TagsJson })
            .ToDictionaryAsync(a => a.Slug, StringComparer.OrdinalIgnoreCase);

        var categories = await db.Categories
            .Where(c => !c.Aspect.IsDeleted && !c.Aspect.Topic.IsDeleted)
            .OrderBy(c => c.Aspect.Topic.OrderIndex)
            .ThenBy(c => c.Aspect.OrderIndex)
            .ThenBy(c => c.OrderIndex)
            .ThenBy(c => c.Id)
            .Select(c => c.Id)
            .ToListAsync();
        var author = await db.Users.Where(u => u.IsActive)
            .OrderByDescending(u => u.Username == "presenter_demo")
            .ThenBy(u => u.Id)
            .Select(u => (Guid?)u.Id)
            .FirstOrDefaultAsync();
        if (categories.Count == 0 || author is null)
        {
            throw new InvalidOperationException("Cần ít nhất một Category có Aspect/Topic còn hiệu lực và một tác giả hoạt động.");
        }

        var created = new List<Article>();
        var index = 0;
        foreach (var subject in Subjects)
        {
            foreach (var format in Formats)
            {
                var category = categories[index++ % categories.Count];
                var slug = $"{Prefix}{subject.Key}-{format.Key}";
                if (existing.TryGetValue(slug, out var article))
                {
                    if (!ArticleMappingExtensions.ParseTags(article.TagsJson).Contains(Tag))
                    {
                        throw new InvalidOperationException($"Slug đã thuộc về dữ liệu khác: {slug}");
                    }
                    continue;
                }

                var title = $"{format.Title}: {subject.Subject}";
                var summary = $"Bài thực hành về cách {subject.Task}.";
                var markdown = $"""
                    # {title}

                    Mục tiêu: {subject.Task}.

                    ## {format.Heading}

                    {format.Guidance}

                    ## Đối chiếu kết quả

                    Kết quả cần quan sát: {subject.Check}. Nếu khác dự kiến, ghi lại đầu vào và vị trí phát sinh sai khác để nhóm có thể kiểm tra lại.
                    """;
                var demo = new Article
                {
                    AuthorId = author.Value,
                    CategoryId = category,
                    Title = title,
                    Slug = slug,
                    Summary = summary,
                    MarkdownContent = markdown,
                    ContentSha256 = HashHelper.ComputeSha256Hex(markdown),
                    Status = ArticleStatus.Published,
                    ReadingTimeMinutes = 1,
                    TagsJson = ArticleMappingExtensions.SerializeTags([Tag, subject.Key])
                };
                demo.Blocks = MarkdownBlockExtractor.ExtractBlocks(demo.Id, markdown);
                created.Add(demo);
            }
        }

        db.Articles.AddRange(created);
        await db.SaveChangesAsync();
        var after = await db.Articles.IgnoreQueryFilters().CountAsync();
        await transaction.CommitAsync();
        Console.WriteLine($"Article rows: before={before}, inserted={created.Count}, after={after}");
    }
}
