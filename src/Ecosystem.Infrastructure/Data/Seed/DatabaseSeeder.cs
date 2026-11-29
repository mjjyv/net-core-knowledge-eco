using Ecosystem.Application.Common;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.Infrastructure.Data.Seed;

/// <summary>
/// Dịch vụ khởi tạo dữ liệu mẫu ban đầu và dữ liệu trình diễn chất lượng cao cho Cơ sở Dữ liệu (Buổi 5, Buổi 8, Phase 15).
/// </summary>
public static class DatabaseSeeder
{
    public static Task SeedAsync(ApplicationDbContext context) => SeedInitialDataAsync(context);

    public static async Task SeedInitialDataAsync(ApplicationDbContext context)
    {
        // 1. Seed Tài khoản mẫu chuẩn BCrypt (Host Admin, Presenter Giảng viên & Audience User)
        if (!await context.Users.IgnoreQueryFilters().AnyAsync())
        {
            var adminUser = new User
            {
                Id = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                Username = "admin_demo",
                Email = "admin@ecosystem.vn",
                FullName = "Hệ Thống Quản Trị Viên",
                PasswordHash = HashPassword("Admin@123456"),
                Role = UserRole.Host,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            var presenterUser = new User
            {
                Id = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                Username = "presenter_demo",
                Email = "presenter@ecosystem.vn",
                FullName = "Giảng Viên Trần Minh",
                PasswordHash = HashPassword("Presenter@123456"),
                Role = UserRole.Presenter,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            var standardUser = new User
            {
                Id = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
                Username = "user_demo",
                Email = "user@ecosystem.vn",
                FullName = "Thành Viên Cộng Đồng",
                PasswordHash = HashPassword("User@123456"),
                Role = UserRole.Audience,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            await context.Users.AddRangeAsync(adminUser, presenterUser, standardUser);
        }

        // 2. Seed Cây Tri Thức (Taxonomy Hierarchy 4 cấp) với Markdown học thuật giàu nội dung
        if (!await context.Topics.IgnoreQueryFilters().AnyAsync())
        {
            var topic1 = new Topic
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                Title = "Lập Trình .NET & ASP.NET Core",
                Slug = "lap-trinh-dotnet-aspnet-core",
                Description = "Nền tảng C# hiện đại, Clean Architecture và RESTful Web API.",
                OrderIndex = 1,
                CreatedAt = DateTime.UtcNow
            };

            var topic2 = new Topic
            {
                Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                Title = "Kiến Trúc Hệ Thống Phân Tán",
                Slug = "kien-truc-he-thong-phan-tan",
                Description = "Thiết kế Microservices, Message Queues và Cache hiệu năng cao.",
                OrderIndex = 2,
                CreatedAt = DateTime.UtcNow
            };

            var aspect1 = new Aspect
            {
                Id = Guid.Parse("11111111-aaaa-1111-1111-111111111111"),
                TopicId = topic1.Id,
                Title = "Kiến Trúc Backend C#",
                Slug = "kien-truc-backend-csharp",
                Description = "Triển khai Clean Architecture, Dependency Injection và xử lý bất đồng bộ.",
                OrderIndex = 1,
                CreatedAt = DateTime.UtcNow
            };

            var aspect2 = new Aspect
            {
                Id = Guid.Parse("22222222-aaaa-2222-2222-222222222222"),
                TopicId = topic2.Id,
                Title = "Cộng Tác Thời Gian Thực SignalR",
                Slug = "cong-tac-thoi-gian-thuc-signalr",
                Description = "Đồng bộ con trỏ chuột và lớp học tương tác thời gian thực.",
                OrderIndex = 1,
                CreatedAt = DateTime.UtcNow
            };

            var category1 = new Category
            {
                Id = Guid.Parse("11111111-aaaa-c111-1111-111111111111"),
                AspectId = aspect1.Id,
                Title = "Clean Architecture & CQRS",
                Slug = "clean-architecture-cqrs",
                Description = "Phân tách Domain, Application, Infrastructure và WebAPI.",
                OrderIndex = 1,
                CreatedAt = DateTime.UtcNow
            };

            var category2 = new Category
            {
                Id = Guid.Parse("11111111-aaaa-c222-1111-111111111111"),
                AspectId = aspect1.Id,
                Title = "Entity Framework Core Advanced",
                Slug = "entity-framework-core-advanced",
                Description = "Tối ưu truy vấn LINQ, Code First Migrations và Change Tracker.",
                OrderIndex = 2,
                CreatedAt = DateTime.UtcNow
            };

            var category3 = new Category
            {
                Id = Guid.Parse("22222222-aaaa-c111-2222-222222222222"),
                AspectId = aspect2.Id,
                Title = "Presence Cursors & Classroom Hub",
                Slug = "presence-cursors-classroom-hub",
                Description = "Quản lý phòng học và giao tiếp SignalR độ trễ thấp.",
                OrderIndex = 1,
                CreatedAt = DateTime.UtcNow
            };

            var baseTime = DateTime.UtcNow;

            var article1 = new Article
            {
                Id = Guid.Parse("11111111-aaaa-c111-a001-111111111111"),
                CategoryId = category1.Id,
                AuthorId = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                Title = "Hướng Dẫn Thiết Kế Solution Chuẩn Clean Architecture Trong .NET 8",
                Slug = "huong-dan-thiet-ke-solution-chuan-clean-architecture-trong-net-8",
                Summary = "Bài viết tổng quan về nguyên lý Dependency Inversion và phân tách trách nhiệm giữa 4 tầng.",
                MarkdownContent = """
                    # Kiến Trúc Clean Architecture Trong .NET 8

                    Phân tách **Domain** trung tâm, **Application** điều phối, **Infrastructure** hạ tầng và **WebAPI** giao diện giúp hệ thống dễ bảo trì và kiểm thử độc lập.

                    ## 1. Sơ Đồ Chiều Phụ Thuộc (Dependency Rule)

                    ```mermaid
                    flowchart LR
                        WebAPI --> Application
                        Infrastructure --> Application
                        Application --> Domain
                    ```

                    ## 2. Cấu Hình DI Chuẩn Hóa

                    ```csharp
                    builder.Services
                        .AddApplicationServices()
                        .AddInfrastructureServices(builder.Configuration);
                    ```

                    ![Sơ đồ Clean Architecture](/api/v1/files/clean-architecture-overview.png)
                    """,
                Status = ArticleStatus.Published,
                ViewCount = 128,
                ReadingTimeMinutes = 8,
                TagsJson = "[\"dotnet8\", \"clean-architecture\", \"csharp\"]",
                CreatedAt = baseTime.AddDays(-5)
            };

            var article2 = new Article
            {
                Id = Guid.Parse("22222222-aaaa-c111-a002-222222222222"),
                CategoryId = category2.Id,
                AuthorId = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                Title = "Hướng Dẫn EF Core LINQ Và N-Tier Architecture Trong .NET 8",
                Slug = "huong-dan-ef-core-linq-va-n-tier-architecture",
                Summary = "Kỹ thuật tối ưu truy vấn EF Core, sử dụng AsNoTracking và phân tầng dịch vụ sạch sẽ.",
                MarkdownContent = """
                    # EF Core & N-Tier Architecture

                    Áp dụng **Repository Pattern** và **Unit of Work** kết hợp LINQ Projection giúp tách bạch hoàn toàn truy vấn SQL khỏi nghiệp vụ.

                    ## Ví Dụ Truy Vấn Chỉ Đọc Tối Ưu

                    ```csharp
                    var articles = await _context.Articles
                        .AsNoTracking()
                        .Where(a => a.Status == ArticleStatus.Published)
                        .OrderByDescending(a => a.CreatedAt)
                        .ToListAsync(ct);
                    ```
                    """,
                Status = ArticleStatus.Published,
                ViewCount = 85,
                ReadingTimeMinutes = 6,
                TagsJson = "[\"ef-core\", \"linq\", \"ntier\"]",
                CreatedAt = baseTime.AddDays(-4)
            };

            var article3 = new Article
            {
                Id = Guid.Parse("33333333-aaaa-c111-a003-333333333333"),
                CategoryId = category2.Id,
                AuthorId = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                Title = "Tối Ưu Pagination Với Skip, Take Và AsNoTracking Trong EF Core",
                Slug = "toi-uu-pagination-voi-skip-take-va-asnotracking",
                Summary = "Phân tích thứ tự Filtering, Searching, Sorting và phân trang cơ sở dữ liệu hiệu năng cao.",
                MarkdownContent = """
                    # Pagination Hiệu Năng Cao

                    Luôn sắp xếp (`OrderBy`) trước khi gọi `Skip`/`Take` và tắt `ChangeTracker` (`AsNoTracking`) cho truy vấn chỉ đọc.

                    ## Công Thức Tính Tổng Trang

                    $$\text{TotalPages} = \left\lceil \frac{\text{TotalCount}}{\text{PageSize}} \right\rceil$$

                    | Tham số | Giá trị mặc định | Giới hạn |
                    | :--- | :---: | :---: |
                    | `pageNumber` | `1` | $\ge 1$ |
                    | `pageSize` | `10` | `1 .. 50` |
                    """,
                Status = ArticleStatus.Published,
                ViewCount = 340,
                ReadingTimeMinutes = 7,
                TagsJson = "[\"pagination\", \"ef-core\", \"performance\"]",
                CreatedAt = baseTime.AddDays(-3)
            };

            var article4 = new Article
            {
                Id = Guid.Parse("44444444-aaaa-c111-a004-444444444444"),
                CategoryId = category2.Id,
                AuthorId = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                Title = "Xây Dựng Global Query Filter Cho Soft Delete Trong EF Core",
                Slug = "xay-dung-global-query-filter-cho-soft-delete",
                Summary = "Cách áp dụng HasQueryFilter tự động loại bỏ bản ghi đã xóa mềm khỏi các truy vấn LINQ.",
                MarkdownContent = """
                    # Soft Delete Pattern

                    Bảo toàn dữ liệu lịch sử với `IsDeleted` và dùng `IgnoreQueryFilters()` khi cần kiểm toán hoặc phục hồi dữ liệu.

                    ```csharp
                    modelBuilder.Entity<Article>().HasQueryFilter(e => !e.IsDeleted);
                    ```
                    """,
                Status = ArticleStatus.Draft,
                ViewCount = 45,
                ReadingTimeMinutes = 5,
                TagsJson = "[\"ef-core\", \"soft-delete\"]",
                CreatedAt = baseTime.AddDays(-2)
            };

            var article5 = new Article
            {
                Id = Guid.Parse("55555555-aaaa-c111-a005-555555555555"),
                CategoryId = category3.Id,
                AuthorId = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                Title = "Kiến Trúc SignalR Hub Cho Lớp Học Tương Tác Thời Gian Thực",
                Slug = "kien-truc-signalr-hub-cho-lop-hoc-tuong-tac",
                Summary = "Đồng bộ slide, con trỏ chuột và tin nhắn nổi với độ trễ thấp bằng ASP.NET Core SignalR.",
                MarkdownContent = """
                    # SignalR Classroom & Collaboration Hubs

                    Quản lý Group theo `RoomCode` và `ArticleId`, phát tán sự kiện thời gian thực và áp dụng **Heartbeat Eviction Policy 30 giây**.

                    ```mermaid
                    sequenceDiagram
                        Client->>ClassroomHub: JoinClassroom("NET801")
                        ClassroomHub-->>Room: ParticipantJoined
                        Host->>ClassroomHub: BroadcastSlideChange(state)
                        ClassroomHub-->>Room: ReceiveSlideChange
                    ```

                    [Tài liệu kiến trúc Realtime](/api/v1/files/signalr-realtime-guide.pdf)
                    """,
                Status = ArticleStatus.Published,
                ViewCount = 512,
                ReadingTimeMinutes = 10,
                TagsJson = "[\"signalr\", \"realtime\", \"websocket\"]",
                CreatedAt = baseTime.AddDays(-1)
            };

            var article6 = new Article
            {
                Id = Guid.Parse("66666666-aaaa-c111-a006-666666666666"),
                CategoryId = category3.Id,
                AuthorId = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                Title = "Lưu Trữ Tệp Đính Kèm An Toàn Với Magic Bytes Và Options Pattern",
                Slug = "luu-tru-tep-dinh-kem-an-toan-magic-bytes",
                Summary = "Phòng chống giả mạo định dạng và Path Traversal khi tải tệp qua multipart/form-data.",
                MarkdownContent = """
                    # File Upload Security & Options Pattern

                    Kiểm tra chữ ký nhị phân (**Magic Bytes**), giới hạn `5MB` mỗi tệp, kiểm tra whitelist đuôi tệp và dùng `Guid` đặt tên tệp lưu trữ trên ổ đĩa.
                    """,
                Status = ArticleStatus.Archived,
                ViewCount = 210,
                ReadingTimeMinutes = 6,
                TagsJson = "[\"security\", \"upload\", \"options\"]",
                CreatedAt = baseTime
            };

            var seededArticles = new[] { article1, article2, article3, article4, article5, article6 };
            foreach (var art in seededArticles)
            {
                art.ContentSha256 = HashHelper.ComputeSha256Hex(art.MarkdownContent);
                art.ConcurrencyToken = Guid.NewGuid();
                art.Blocks = MarkdownBlockExtractor.ExtractBlocks(art.Id, art.MarkdownContent);
            }

            await context.Topics.AddRangeAsync(topic1, topic2);
            await context.Aspects.AddRangeAsync(aspect1, aspect2);
            await context.Categories.AddRangeAsync(category1, category2, category3);
            await context.Articles.AddRangeAsync(seededArticles);
        }

        // 3. Seed Sinh viên mẫu (Lab Buổi 1)
        if (!await context.Students.IgnoreQueryFilters().AnyAsync())
        {
            var student1 = new Student("Nguyễn Văn An", "Công nghệ thông tin", 3.8)
            {
                Id = Guid.Parse("33333333-3333-3333-3333-333333333331"),
                CreatedAt = DateTime.UtcNow
            };

            var student2 = new Student("Trần Thị Bình", "Khoa học máy tính", 3.9)
            {
                Id = Guid.Parse("33333333-3333-3333-3333-333333333332"),
                CreatedAt = DateTime.UtcNow
            };

            await context.Students.AddRangeAsync(student1, student2);
        }

        // 4. Seed Phiên Lớp Học Trực Tuyến & Thành Viên (ClassroomSessions & SessionParticipants - Phase 14/15/16)
        if (!await context.ClassroomSessions.IgnoreQueryFilters().AnyAsync())
        {
            var now = DateTime.UtcNow;
            var signalrArticleId = Guid.Parse("55555555-aaaa-c111-a005-555555555555");
            var liveSession = new ClassroomSession
            {
                Id = Guid.Parse("77777777-7777-7777-7777-777777777701"),
                HostId = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                ArticleId = signalrArticleId,
                RoomCode = "NET801",
                Title = "Buổi Thực Hành SignalR ClassroomHub & Bundle PKM",
                Status = SessionStatus.Active,
                IsSpotlightActive = true,
                StartedAt = now.AddMinutes(-15),
                CreatedAt = now.AddHours(-1)
            };

            var scheduledSession = new ClassroomSession
            {
                Id = Guid.Parse("77777777-7777-7777-7777-777777777702"),
                HostId = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                ArticleId = Guid.Parse("11111111-aaaa-c111-a001-111111111111"),
                RoomCode = "ARCH02",
                Title = "Seminar Clean Architecture & EF Core Query Optimization",
                Status = SessionStatus.Scheduled,
                IsSpotlightActive = false,
                CreatedAt = now
            };

            await context.ClassroomSessions.AddRangeAsync(liveSession, scheduledSession);

            if (!await context.SessionParticipants.IgnoreQueryFilters().AnyAsync())
            {
                await context.SessionParticipants.AddRangeAsync(
                    new SessionParticipant
                    {
                        Id = Guid.Parse("77777777-bbbb-7777-7777-777777777701"),
                        SessionId = liveSession.Id,
                        UserId = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                        Role = UserRole.Presenter,
                        CanInteract = true,
                        JoinedAtUtc = now.AddMinutes(-15),
                        CreatedAt = now
                    },
                    new SessionParticipant
                    {
                        Id = Guid.Parse("77777777-bbbb-7777-7777-777777777702"),
                        SessionId = liveSession.Id,
                        UserId = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
                        Role = UserRole.Audience,
                        CanInteract = false,
                        JoinedAtUtc = now.AddMinutes(-10),
                        CreatedAt = now
                    });
            }
        }

        await context.SaveChangesAsync();
    }

    /// <summary>
    /// Nạp dữ liệu trình diễn mở rộng (tùy chọn cho môi trường demo/trình bày đồ án).
    /// Đảm bảo idempotent và luôn chạy sau SeedInitialDataAsync.
    /// </summary>
    public static async Task SeedShowcaseDataAsync(ApplicationDbContext context)
    {
        await SeedInitialDataAsync(context);

        var showcaseTopicSlug = "tri-tue-nhan-tao-va-pkm";
        if (await context.Topics.IgnoreQueryFilters().AnyAsync(t => t.Slug == showcaseTopicSlug))
        {
            return;
        }

        var now = DateTime.UtcNow;
        var showcaseTopic = new Topic
        {
            Id = Guid.Parse("88888888-8888-8888-8888-888888888888"),
            Title = "Quản Trị Tri Thức Cá Nhân & Bảo Mật",
            Slug = showcaseTopicSlug,
            Description = "Các chủ đề nâng cao về Local-First PKM, đồng bộ Markdown và bảo mật Web API.",
            OrderIndex = 3,
            CreatedAt = now
        };

        var showcaseAspect = new Aspect
        {
            Id = Guid.Parse("88888888-aaaa-8888-8888-888888888888"),
            TopicId = showcaseTopic.Id,
            Title = "Giao Thức Liên Thông & Bảo Mật API",
            Slug = "giao-thuc-lien-thong-va-bao-mat-api",
            Description = "Deep-link ecosystem://, ProblemDetails RFC 7807 và kiểm soát RBAC.",
            OrderIndex = 1,
            CreatedAt = now
        };

        var showcaseCategory = new Category
        {
            Id = Guid.Parse("88888888-aaaa-c888-8888-888888888888"),
            AspectId = showcaseAspect.Id,
            Title = "Deep-Link Sync & RFC 7807",
            Slug = "deep-link-sync-rfc-7807",
            Description = "Đồng bộ tri thức hai chiều giữa Web Portal và Desktop PKM.",
            OrderIndex = 1,
            CreatedAt = now
        };

        var showcaseArticle = new Article
        {
            Id = Guid.Parse("88888888-aaaa-c888-a008-888888888888"),
            CategoryId = showcaseCategory.Id,
            AuthorId = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
            Title = "Chuẩn Hóa Gói Dữ Liệu ecosystem://bundle Cho Đồng Bộ Một Chạm",
            Slug = "chuan-hoa-goi-du-lieu-ecosystem-bundle",
            Summary = "Chi tiết cấu trúc JSON bundle, categoryPath và trích xuất tệp đính kèm từ Markdown.",
            MarkdownContent = "# Gói Dữ Liệu ecosystem://bundle\n\nCho phép đồng bộ trọn vẹn Markdown, tags và liên kết tệp đính kèm về ứng dụng PKM.\n\n![Bundle Sync](/api/v1/files/bundle-sync-flow.png)",
            Status = ArticleStatus.Published,
            ViewCount = 96,
            ReadingTimeMinutes = 5,
            TagsJson = "[\"ecosystem\", \"bundle\", \"markdown\", \"pkm\"]",
            CreatedAt = now
        };

        await context.Topics.AddAsync(showcaseTopic);
        await context.Aspects.AddAsync(showcaseAspect);
        await context.Categories.AddAsync(showcaseCategory);
        await context.Articles.AddAsync(showcaseArticle);
        await context.SaveChangesAsync();
    }

    private static string HashPassword(string password)
    {
        return BCrypt.Net.BCrypt.HashPassword(password, workFactor: 11);
    }
}
