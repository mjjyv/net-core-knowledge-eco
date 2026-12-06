using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Ecosystem.Application.Common;
using Ecosystem.Domain.Entities;
using Ecosystem.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Ecosystem.Infrastructure.Data.Seed;

/// <summary>
/// Kết quả chạy bộ nạp dữ liệu mẫu 500 bài viết theo hệ thống phân loại 7 Topic / 38 Aspect (docs/topic.txt).
/// </summary>
public sealed record KnowledgeCatalogSeedSummary(
    int TopicsAdded,
    int AspectsAdded,
    int CategoriesAdded,
    int ArticlesAdded,
    int TotalCatalogArticles);

/// <summary>
/// Bộ khởi tạo dữ liệu mẫu học thuật quy mô lớn (500 bài viết) chia đều vào hệ thống phân loại 100–700 (docs/topic.txt).
/// Thiết kế hoàn toàn idempotent (dựa trên Slug định danh) và tách biệt khỏi SeedInitialDataAsync để không ảnh hưởng bộ test nền tảng.
/// </summary>
public static class KnowledgeCatalogSeeder
{
    public const int TargetArticleCount = 500;

    private sealed record TopicSpec(string Code, string Title, string EnglishName, int OrderIndex, AspectSpec[] Aspects);
    private sealed record AspectSpec(string Code, string Title, string EnglishName);

    private static readonly TopicSpec[] CatalogSpecs =
    [
        new("100", "100: Hệ thống Hình thức & Quy chiếu", "Formal Systems & Reference", 100,
        [
            new("110", "110 Khoa học Thông tin & Quy chiếu", "Information & Reference Science"),
            new("120", "120 Logic học", "Logic"),
            new("130", "130 Toán học Thuần túy", "Pure Mathematics"),
            new("140", "140 Toán học Ứng dụng & Tính toán", "Applied & Computational Mathematics")
        ]),
        new("200", "200: Thế giới Tự nhiên & Vũ trụ", "Natural & Physical Sciences", 200,
        [
            new("210", "210 Thiên văn & Vũ trụ học", "Astronomy & Cosmology"),
            new("220", "220 Vật lý học", "Physics"),
            new("230", "230 Hóa học", "Chemistry"),
            new("240", "240 Khoa học Trái Đất", "Earth Sciences"),
            new("250", "250 Sinh học", "Biology")
        ]),
        new("300", "300: Bản thể Con người & Sức khỏe", "Human Self & Wellness", 300,
        [
            new("310", "310 Sinh học Người", "Human Biology"),
            new("320", "320 Y học Lâm sàng", "Clinical Medicine"),
            new("330", "330 Y học Dự phòng & Sức khỏe Toàn diện", "Preventive Medicine & Wellness"),
            new("340", "340 Đời sống Cá thể & Trải nghiệm Con người", "Human Life & Everyday Experience")
        ]),
        new("400", "400: Xã hội & Thể chế Tập thể", "Society & Institutions", 400,
        [
            new("410", "410 Xã hội học & Nhân học", "Sociology & Anthropology"),
            new("420", "420 Tâm lý học Xã hội", "Social Psychology"),
            new("430", "430 Khoa học Chính trị", "Political Science"),
            new("440", "440 Kinh tế học", "Economics"),
            new("450", "450 Khoa học Pháp lý", "Law & Jurisprudence"),
            new("460", "460 Khoa học Giáo dục", "Education Science"),
            new("470", "470 Nghiên cứu Truyền thông", "Communication & Media Studies")
        ]),
        new("500", "500: Văn hóa, Tư tưởng & Tinh thần", "Culture, Thought & Belief", 500,
        [
            new("510", "510 Triết học", "Philosophy"),
            new("520", "520 Tôn giáo học & Thần học", "Religious Studies & Theology"),
            new("530", "530 Ngôn ngữ học", "Linguistics"),
            new("540", "540 Nghiên cứu Văn học", "Literary Studies"),
            new("550", "550 Nghệ thuật học", "Art Studies")
        ]),
        new("600", "600: Công nghệ & Kỹ thuật Ứng dụng", "Technology & Applied Systems", 600,
        [
            new("610", "610 Điện toán", "Computing"),
            new("620", "620 Kỹ thuật Điện & Điện tử", "Electrical & Electronic Engineering"),
            new("630", "630 Kỹ thuật Cơ khí", "Mechanical Engineering"),
            new("640", "640 Kỹ thuật Xây dựng", "Civil Engineering"),
            new("650", "650 Khoa học & Kỹ thuật Vật liệu", "Materials Science & Engineering"),
            new("660", "660 Kỹ thuật Năng lượng", "Energy Engineering"),
            new("670", "670 Kỹ thuật Hàng không Vũ trụ", "Aerospace Engineering"),
            new("680", "680 Kỹ thuật Y sinh", "Biomedical Engineering"),
            new("690", "690 Kỹ thuật Môi trường & Nông nghiệp Công nghệ", "Environmental & Agricultural Engineering")
        ]),
        new("700", "700: Tọa độ Thực tại: Không gian & Thời gian", "Context: Geography & History", 700,
        [
            new("710", "710 Địa lý học", "Geography"),
            new("720", "720 Lịch sử học", "History"),
            new("730", "730 Khảo cổ học", "Archaeology"),
            new("740", "740 Tiểu sử học", "Biographical Studies")
        ])
    ];

    /// <summary>
    /// 14 góc tiếp cận học thuật giúp mỗi Aspect có 13–14 tiêu đề hoàn toàn riêng biệt (38 * 13 + 6 = 500).
    /// </summary>
    private static readonly string[] ArticleTitleAngles =
    [
        "Nhập Môn & Hệ Khái Niệm Cốt Lõi Trong {0}",
        "Lịch Sử Hình Thành Và Các Cột Mốc Kinh Điển Của {0}",
        "Phương Pháp Luận Nghiên Cứu Và Hệ Tiên Đề Trong {0}",
        "Mô Hình Hóa Cấu Trúc Và Quy Luật Vận Hành Của {0}",
        "Phân Tích Hệ Thống Và Tư Duy Phản Biện Trong {0}",
        "Các Trường Phái Tiêu Biểu Và Tranh Luận Hiện Đại Về {0}",
        "Chuẩn Hóa Thuật Ngữ, Phân Loại Và Bản Đồ Tri Thức {0}",
        "Ứng Dụng Thực Tiễn Và Nghiên Cứu Tình Huống Trong {0}",
        "Kỹ Thuật Đo Lường, Đánh Giá Và Kiểm Chứng Dữ Liệu {0}",
        "Tối Ưu Hóa Quy Trình Và Thiết Kế Giải Pháp Liên Ngành Với {0}",
        "Thách Thức Đương Đại Và Đạo Đức Khoa Học Trong {0}",
        "Xu Hướng Chuyển Đổi Số Và Tự Động Hóa Nghiên Cứu {0}",
        "Tổng Hợp Tài Liệu Kinh Điển Và Lộ Trình Tự Học {0}",
        "Chuyên Đề Nâng Cao: Dự Báo Tương Lai Phát Triển Của {0}"
    ];

    private static readonly string[] ReusableMarkdownTemplates =
    [
        """
        # {TITLE}

        > **Phân loại tri thức:** `{TOPIC}` → `{ASPECT}` → `{CATEGORY}`  
        > **Mã chuyên đề:** `{CODE}`

        ## 1. Tổng Quan & Bối Cảnh Nghiên Cứu

        Chuyên đề này hệ thống hóa các khái niệm nền tảng, mối liên hệ giữa lý thuyết và thực tiễn trong lĩnh vực **{ASPECT_CLEAN}**, giúp người học xây dựng khung tư duy mạch lạc và khả năng liên kết đa ngành trên **The Ecosystem**.

        ## 2. Sơ Đồ Luồng Tri Thức

        ```mermaid
        flowchart LR
            A[Khái niệm nền tảng] --> B[Mô hình phân tích]
            B --> C[Kiểm chứng thực nghiệm]
            C --> D[Ứng dụng liên ngành]
        ```

        ## 3. Khung Đánh Giá Cốt Lõi

        | Trụ cột | Mục tiêu phân tích | Tiêu chí kiểm chứng |
        | :--- | :--- | :--- |
        | Khái niệm | Định nghĩa chính xác biên độ vấn đề | Tính nhất quán thuật ngữ |
        | Phương pháp | Lựa chọn mô hình và công cụ phù hợp | Khả năng tái lập kết quả |
        | Ứng dụng | Chuyển hóa tri thức thành giải pháp | Tác động đo lường được |

        ## 4. Điểm Nhấn Ghi Nhớ

        - Xác định rõ giả thuyết trung tâm trước khi mở rộng phạm vi khảo sát.
        - Kết nối ghi chú bằng liên kết hai chiều để hình thành đồ thị tri thức bền vững.
        - Đối chiếu nguồn tham khảo gốc nhằm hạn chế thiên lệch diễn giải.
        """,

        """
        # {TITLE}

        Bài viết thuộc chuyên mục **{CATEGORY}** trong nhánh **{ASPECT_CLEAN}**, tập trung vào cấu trúc định lượng, mô hình hóa và tiêu chuẩn kiểm định khoa học.

        ## 1. Mô Hình Định Lượng Tổng Quát

        Trong phân tích hệ thống hiện đại, mức độ hội tụ tri thức giữa mô hình lý thuyết $M$ và quan sát thực nghiệm $O$ có thể biểu diễn khái quát qua chỉ số sai lệch chuẩn hóa:

        $$\varepsilon = \frac{1}{N}\sum_{i=1}^{N} \left| M(x_i) - O(x_i) \right|$$

        ## 2. Quy Trình Triển Khai 4 Bước

        1. **Thu thập & Chuẩn hóa:** Tập hợp dữ liệu gốc và loại bỏ nhiễu biên.
        2. **Xây dựng giả thuyết:** Hình thức hóa quan hệ nhân quả giữa các biến chính.
        3. **Thử nghiệm đối chứng:** So sánh kết quả trên tập kiểm định độc lập.
        4. **Tổng kết & Xuất bản:** Lưu trữ phiên bản Markdown chuẩn hóa để cộng đồng phản biện.

        ## 3. Tóm Lược Thực Hành

        - Luôn ghi rõ phạm vi hiệu lực của mô hình và các điều kiện biên.
        - Chia nhỏ vấn đề phức tạp thành các khối tri thức độc lập, dễ kiểm tra và tái sử dụng.
        """,

        """
        # {TITLE}

        ## 1. Đặt Vấn Đề

        Trong bức tranh toàn cảnh của **{TOPIC_CLEAN}**, mảng **{ASPECT_CLEAN}** đóng vai trò cầu nối giữa tư duy hệ thống và ứng dụng đời sống. Tài liệu này cung cấp bộ khung đối chiếu nhanh cho người nghiên cứu và sinh viên.

        ## 2. Trình Tự Phản Biện & Tổng Hợp

        ```mermaid
        sequenceDiagram
            participant N as Người nghiên cứu
            participant K as Kho tri thức
            participant P as Phản biện cộng đồng
            N->>K: Tra cứu khái niệm nền tảng
            K-->>N: Trả về tài liệu & liên kết chéo
            N->>P: Đề xuất luận điểm mới
            P-->>N: Hiệu chỉnh & chuẩn hóa tri thức
        ```

        ## 3. Danh Mục Kiểm Tra Chất Lượng (Checklist)

        - [x] Xác minh ngữ cảnh lịch sử và nguồn gốc thuật ngữ.
        - [x] Phân biệt rõ dữ kiện thực nghiệm với nhận định chủ quan.
        - [x] Đính kèm ví dụ minh họa cụ thể thuộc nhóm **{CATEGORY}**.
        - [x] Chuẩn hóa cấu trúc heading giúp mục lục tự động hiển thị rõ ràng.
        """,

        """
        # {TITLE}

        ## 1. Cấu Trúc Kiến Thức Trọng Tâm

        Chuyên đề **{ASPECT_CLEAN}** thường được tiếp cận theo hai trục song song: **trục nền tảng lý thuyết** (nguyên lý, định luật, hệ tiên đề) và **trục ứng dụng thực tiễn** (phương pháp, công cụ, tình huống triển khai).

        ## 2. Bảng So Sánh Cách Tiếp Cận

        | Tiêu chí | Tiếp cận cổ điển | Tiếp cận liên ngành hiện đại |
        | :--- | :--- | :--- |
        | Phạm vi | Chuyên sâu từng phân ngành hẹp | Kết nối đa ngành, hệ thống mở |
        | Công cụ | Quan sát & phân tích thủ công | Mô phỏng số, dữ liệu lớn & đồ thị tri thức |
        | Đầu ra | Tài liệu tĩnh | Tri thức sống, cập nhật & cộng tác thời gian thực |

        ## 3. Gợi Ý Mở Rộng Nghiên Cứu

        Người đọc có thể lưu bài viết này vào **Local-First PKM Workspace**, bổ sung liên kết `[[Wiki-links]]` tới các chuyên đề lân cận trong nhóm **{TOPIC_CLEAN}** để hoàn thiện bản đồ học tập cá nhân.
        """,

        """
        # {TITLE}

        ## 1. Tóm Tắt Điều Hành

        Tài liệu tổng hợp các nguyên tắc thực hành tốt nhất cho chuyên đề **{ASPECT_CLEAN}** thuộc nhánh **{CATEGORY}**. Nội dung được tổ chức theo cấu trúc mô-đun nhằm phục vụ cả việc tự học lẫn thảo luận trực tiếp trong phòng học tương tác.

        ## 2. Ba Nguyên Tắc Vàng

        1. **Tính minh bạch:** Mọi luận điểm đều gắn với dẫn chứng hoặc cơ sở lập luận kiểm chứng được.
        2. **Tính kế thừa:** Xây dựng trên hệ thống phân loại chuẩn (`{CODE}`) để dễ dàng tra cứu chéo.
        3. **Tính tiến hóa:** Liên tục rà soát, cập nhật phiên bản mới khi có phát hiện khoa học hoặc công nghệ mới.

        ## 3. Câu Hỏi Thảo Luận Lớp Học

        - Những giới hạn lớn nhất của mô hình hiện tại trong **{ASPECT_CLEAN}** là gì?
        - Làm thế nào để kết hợp góc nhìn từ các lĩnh vực khác nhằm tạo ra đột phá thực tiễn?
        """
    ];

    /// <summary>
    /// Nạp đầy đủ hệ thống 7 Topic, 38 Aspect, 76 Category (từ docs/topic.txt) và đúng 500 bài viết chia đều.
    /// Hoàn toàn idempotent: gọi nhiều lần không tạo bản ghi trùng lặp.
    /// </summary>
    public static async Task<KnowledgeCatalogSeedSummary> SeedCatalog500Async(
        ApplicationDbContext context,
        CancellationToken cancellationToken = default)
    {
        // Đảm bảo các tài khoản mẫu (Host/Presenter) đã tồn tại
        await DatabaseSeeder.SeedInitialDataAsync(context);

        var authorIds = await context.Users
            .IgnoreQueryFilters()
            .Where(u => u.Role == UserRole.Host || u.Role == UserRole.Presenter)
            .OrderBy(u => u.Username)
            .Select(u => u.Id)
            .ToListAsync(cancellationToken);

        if (authorIds.Count == 0)
        {
            var fallbackUserId = await context.Users
                .IgnoreQueryFilters()
                .Select(u => u.Id)
                .FirstAsync(cancellationToken);
            authorIds.Add(fallbackUserId);
        }

        var existingTopics = await context.Topics
            .IgnoreQueryFilters()
            .ToDictionaryAsync(t => t.Slug, StringComparer.OrdinalIgnoreCase, cancellationToken);
        var existingAspects = await context.Aspects
            .IgnoreQueryFilters()
            .ToDictionaryAsync(a => a.Slug, StringComparer.OrdinalIgnoreCase, cancellationToken);
        var existingCategories = await context.Categories
            .IgnoreQueryFilters()
            .ToDictionaryAsync(c => c.Slug, StringComparer.OrdinalIgnoreCase, cancellationToken);
        var existingArticleSlugs = new HashSet<string>(
            await context.Articles.IgnoreQueryFilters().Select(a => a.Slug).ToListAsync(cancellationToken),
            StringComparer.OrdinalIgnoreCase);

        var now = DateTime.UtcNow;
        var topicsAdded = 0;
        var aspectsAdded = 0;
        var categoriesAdded = 0;

        var aspectEntries = new List<(TopicSpec Topic, AspectSpec Aspect, Category TheoryCat, Category AppliedCat)>(38);

        foreach (var topicSpec in CatalogSpecs)
        {
            var topicSlug = SlugHelper.GenerateSlug($"catalog-{topicSpec.Code}-{topicSpec.Title}");
            if (!existingTopics.TryGetValue(topicSlug, out var topic))
            {
                topic = new Topic
                {
                    Id = CreateDeterministicGuid($"topic:{topicSpec.Code}"),
                    Title = $"{topicSpec.Title} ({topicSpec.EnglishName})",
                    Slug = topicSlug,
                    Description = $"Hệ thống phân loại tri thức nhóm {topicSpec.Code} — {topicSpec.EnglishName}.",
                    OrderIndex = topicSpec.OrderIndex,
                    CreatedAt = now
                };
                await context.Topics.AddAsync(topic, cancellationToken);
                existingTopics[topicSlug] = topic;
                topicsAdded++;
            }

            var aspectOrder = 1;
            foreach (var aspectSpec in topicSpec.Aspects)
            {
                var aspectSlug = SlugHelper.GenerateSlug($"catalog-{aspectSpec.Code}-{aspectSpec.Title}");
                if (!existingAspects.TryGetValue(aspectSlug, out var aspect))
                {
                    aspect = new Aspect
                    {
                        Id = CreateDeterministicGuid($"aspect:{aspectSpec.Code}"),
                        TopicId = topic.Id,
                        Title = $"{aspectSpec.Title} ({aspectSpec.EnglishName})",
                        Slug = aspectSlug,
                        Description = $"Khía cạnh chuyên ngành {aspectSpec.Code} thuộc {topicSpec.Title} ({aspectSpec.EnglishName}).",
                        OrderIndex = aspectOrder,
                        CreatedAt = now
                    };
                    await context.Aspects.AddAsync(aspect, cancellationToken);
                    existingAspects[aspectSlug] = aspect;
                    aspectsAdded++;
                }

                var cleanAspectName = StripNumericPrefix(aspectSpec.Title);
                var theorySlug = SlugHelper.GenerateSlug($"cat-{aspectSpec.Code}-nen-tang-ly-thuyet");
                if (!existingCategories.TryGetValue(theorySlug, out var theoryCat))
                {
                    theoryCat = new Category
                    {
                        Id = CreateDeterministicGuid($"category:{aspectSpec.Code}:theory"),
                        AspectId = aspect.Id,
                        Title = $"{aspectSpec.Code}.1 Nền tảng Lý thuyết — {cleanAspectName}",
                        Slug = theorySlug,
                        Description = $"Khái niệm nền tảng, hệ tiên đề và lý thuyết cốt lõi của {cleanAspectName}.",
                        OrderIndex = 1,
                        CreatedAt = now
                    };
                    await context.Categories.AddAsync(theoryCat, cancellationToken);
                    existingCategories[theorySlug] = theoryCat;
                    categoriesAdded++;
                }

                var appliedSlug = SlugHelper.GenerateSlug($"cat-{aspectSpec.Code}-nghien-cuu-ung-dung");
                if (!existingCategories.TryGetValue(appliedSlug, out var appliedCat))
                {
                    appliedCat = new Category
                    {
                        Id = CreateDeterministicGuid($"category:{aspectSpec.Code}:applied"),
                        AspectId = aspect.Id,
                        Title = $"{aspectSpec.Code}.2 Nghiên cứu & Ứng dụng — {cleanAspectName}",
                        Slug = appliedSlug,
                        Description = $"Phương pháp thực nghiệm, nghiên cứu tình huống và ứng dụng thực tiễn của {cleanAspectName}.",
                        OrderIndex = 2,
                        CreatedAt = now
                    };
                    await context.Categories.AddAsync(appliedCat, cancellationToken);
                    existingCategories[appliedSlug] = appliedCat;
                    categoriesAdded++;
                }

                aspectEntries.Add((topicSpec, aspectSpec, theoryCat, appliedCat));
                aspectOrder++;
            }
        }

        // Lưu Taxonomy trước khi nạp 500 bài viết để đảm bảo khóa ngoại hợp lệ
        if (topicsAdded > 0 || aspectsAdded > 0 || categoriesAdded > 0)
        {
            await context.SaveChangesAsync(cancellationToken);
        }

        // Chia đều chính xác 500 bài viết vào 38 Aspect: 38 * 13 = 494, dư 6 => 6 Aspect đầu có 14 bài, 32 Aspect còn lại có 13 bài
        var basePerAspect = TargetArticleCount / aspectEntries.Count; // 13
        var remainder = TargetArticleCount % aspectEntries.Count;     // 6

        var articlesToAdd = new List<Article>(TargetArticleCount);
        var globalIndex = 0;

        for (var aspectIdx = 0; aspectIdx < aspectEntries.Count; aspectIdx++)
        {
            var (topicSpec, aspectSpec, theoryCat, appliedCat) = aspectEntries[aspectIdx];
            var cleanTopicName = StripNumericPrefix(topicSpec.Title);
            var cleanAspectName = StripNumericPrefix(aspectSpec.Title);
            var countForAspect = basePerAspect + (aspectIdx < remainder ? 1 : 0);

            for (var localIdx = 0; localIdx < countForAspect; localIdx++)
            {
                globalIndex++;
                var targetCategory = (localIdx % 2 == 0) ? theoryCat : appliedCat;
                var angleTemplate = ArticleTitleAngles[localIdx % ArticleTitleAngles.Length];
                var title = $"[{aspectSpec.Code}-{localIdx + 1:D2}] {string.Format(angleTemplate, cleanAspectName)}";
                var slug = SlugHelper.GenerateSlug($"kb-{aspectSpec.Code}-{localIdx + 1:D2}-{cleanAspectName}-{globalIndex:D3}");

                if (existingArticleSlugs.Contains(slug))
                {
                    continue;
                }

                var template = ReusableMarkdownTemplates[(globalIndex - 1) % ReusableMarkdownTemplates.Length];
                var markdown = template
                    .Replace("{TITLE}", title, StringComparison.Ordinal)
                    .Replace("{TOPIC}", topicSpec.Title, StringComparison.Ordinal)
                    .Replace("{TOPIC_CLEAN}", cleanTopicName, StringComparison.Ordinal)
                    .Replace("{ASPECT}", aspectSpec.Title, StringComparison.Ordinal)
                    .Replace("{ASPECT_CLEAN}", cleanAspectName, StringComparison.Ordinal)
                    .Replace("{CATEGORY}", targetCategory.Title, StringComparison.Ordinal)
                    .Replace("{CODE}", $"{aspectSpec.Code}.{localIdx + 1:D2}", StringComparison.Ordinal);

                var articleId = CreateDeterministicGuid($"article:{aspectSpec.Code}:{localIdx + 1:D2}");
                var authorId = authorIds[(globalIndex - 1) % authorIds.Count];
                var tags = new[]
                {
                    $"topic-{topicSpec.Code}",
                    $"aspect-{aspectSpec.Code}",
                    SlugHelper.GenerateSlug(cleanAspectName),
                    localIdx % 2 == 0 ? "ly-thuyet" : "ung-dung"
                };

                var article = new Article
                {
                    Id = articleId,
                    CategoryId = targetCategory.Id,
                    AuthorId = authorId,
                    Title = title,
                    Slug = slug,
                    Summary = $"Tài liệu học thuật #{globalIndex:D3} thuộc {aspectSpec.Title} ({targetCategory.Title}), trình bày hệ thống khái niệm và ứng dụng thực tiễn.",
                    MarkdownContent = markdown,
                    ContentSha256 = HashHelper.ComputeSha256Hex(markdown),
                    ConcurrencyToken = CreateDeterministicGuid($"concurrency:{articleId}"),
                    Status = ArticleStatus.Published,
                    ViewCount = 20 + ((globalIndex * 17) % 480),
                    LikeCount = 2 + ((globalIndex * 7) % 95),
                    ReadingTimeMinutes = 4 + (globalIndex % 8),
                    TagsJson = JsonSerializer.Serialize(tags),
                    Blocks = MarkdownBlockExtractor.ExtractBlocks(articleId, markdown),
                    CreatedAt = now.AddHours(-(TargetArticleCount - globalIndex + 1))
                };

                articlesToAdd.Add(article);
                existingArticleSlugs.Add(slug);
            }
        }

        if (articlesToAdd.Count > 0)
        {
            // Nạp theo lô 100 bài viết để tối ưu bộ nhớ và tốc độ EF Core
            const int batchSize = 100;
            for (var i = 0; i < articlesToAdd.Count; i += batchSize)
            {
                var batch = articlesToAdd.Skip(i).Take(batchSize).ToList();
                await context.Articles.AddRangeAsync(batch, cancellationToken);
                await context.SaveChangesAsync(cancellationToken);
            }
        }

        var totalCatalogArticles = await context.Articles
            .IgnoreQueryFilters()
            .CountAsync(a => a.Slug.StartsWith("kb-"), cancellationToken);

        return new KnowledgeCatalogSeedSummary(
            topicsAdded,
            aspectsAdded,
            categoriesAdded,
            articlesToAdd.Count,
            totalCatalogArticles);
    }

    private static string StripNumericPrefix(string raw)
    {
        var idx = raw.IndexOf(':');
        if (idx >= 0 && idx < 6)
        {
            return raw[(idx + 1)..].Trim();
        }

        var spaceIdx = raw.IndexOf(' ');
        if (spaceIdx > 0 && spaceIdx <= 4 && raw[..spaceIdx].All(char.IsDigit))
        {
            return raw[(spaceIdx + 1)..].Trim();
        }

        return raw.Trim();
    }

    private static Guid CreateDeterministicGuid(string key)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes($"TheEcosystem.Catalog500::{key}"));
        var bytes = new byte[16];
        Array.Copy(hash, bytes, 16);
        return new Guid(bytes);
    }
}
