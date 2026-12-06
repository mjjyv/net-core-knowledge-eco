import type { ArchitectureDataset } from "./schema";

export const ARCHITECTURE_DATASET: ArchitectureDataset = {
  version: "2.0.0",
  title: "The Ecosystem — Clean Architecture × 7 MECE Vertical Aspects",
  layers: [
    {
      id: "webapi",
      order: 0,
      title: "Presentation & Entry Points",
      projectName: "Ecosystem.WebAPI",
      shortRole: "13 REST Controllers, 2 SignalR Hubs, 3 Background Workers, Middleware Pipeline & DI Root",
      dependencyNote: "Phụ thuộc vào Application, Domain & Infrastructure (chỉ để lắp ghép DI)",
      accentHex: "#0F766E"
    },
    {
      id: "application",
      order: 1,
      title: "Use Cases & Contracts",
      projectName: "Ecosystem.Application",
      shortRole: "Services điều phối nghiệp vụ, DTOs, AutoMapper, Options Pattern & Port Interfaces",
      dependencyNote: "Chỉ phụ thuộc Ecosystem.Domain — tách biệt hoàn toàn khỏi EF Core & HTTP",
      accentHex: "#0369A1"
    },
    {
      id: "domain",
      order: 2,
      title: "Core Domain",
      projectName: "Ecosystem.Domain",
      shortRole: "10 Entities, Enums, Domain Exceptions, BaseEntity & IRepository/IUnitOfWork",
      dependencyNote: "Tầng lõi độc lập tuyệt đối — 0 tham chiếu tầng ngoài",
      accentHex: "#B45309"
    },
    {
      id: "infrastructure",
      order: 3,
      title: "Persistence & External Adapters",
      projectName: "Ecosystem.Infrastructure",
      shortRole: "EF Core 8 (SQLite / SQL Server 2022), Repositories, BCrypt/JWT, LocalFiles, YouTube HTTP & Seeders",
      dependencyNote: "Hiện thực hóa Interfaces của Domain & Application (Dependency Inversion)",
      accentHex: "#475569"
    }
  ],
  aspects: [
    {
      id: "identity",
      order: 0,
      shortCode: "V1",
      title: "Identity & Access",
      subtitle: "Xác thực, JWT & Quản trị người dùng",
      protocol: "REST (HTTP)",
      accentHex: "#0F766E",
      badgeClass:
        "border-teal-300/80 bg-teal-50 text-teal-800 dark:border-teal-700/70 dark:bg-teal-950/60 dark:text-teal-300"
    },
    {
      id: "taxonomy",
      order: 1,
      shortCode: "V2",
      title: "Knowledge Taxonomy",
      subtitle: "Cây phân loại 3 cấp Topic → Aspect → Category",
      protocol: "REST (HTTP)",
      accentHex: "#15803D",
      badgeClass:
        "border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-300"
    },
    {
      id: "content",
      order: 2,
      shortCode: "V3",
      title: "Content & PKM Sync",
      subtitle: "Bài viết Markdown, Block AST, Bundle & ZIP",
      protocol: "REST (HTTP)",
      accentHex: "#B45309",
      badgeClass:
        "border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-300"
    },
    {
      id: "ingestion",
      order: 3,
      shortCode: "V4",
      title: "Automated Ingestion",
      subtitle: "Hàng đợi nạp phụ đề YouTube chạy nền",
      protocol: "REST + Channel<T>",
      accentHex: "#C2410C",
      badgeClass:
        "border-orange-300/80 bg-orange-50 text-orange-800 dark:border-orange-700/70 dark:bg-orange-950/60 dark:text-orange-300"
    },
    {
      id: "files",
      order: 4,
      shortCode: "V5",
      title: "File & Asset Storage",
      subtitle: "Upload đa tầng, Magic Bytes & Anti-Traversal",
      protocol: "REST multipart",
      accentHex: "#0369A1",
      badgeClass:
        "border-sky-300/80 bg-sky-50 text-sky-800 dark:border-sky-700/70 dark:bg-sky-950/60 dark:text-sky-300"
    },
    {
      id: "realtime",
      order: 5,
      shortCode: "V6",
      title: "Realtime Classroom",
      subtitle: "SignalR MessagePack, Spotlight & Yjs CRDT",
      protocol: "REST + SignalR WS",
      accentHex: "#BE123C",
      badgeClass:
        "border-rose-300/80 bg-rose-50 text-rose-800 dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-300"
    },
    {
      id: "ops",
      order: 6,
      shortCode: "V7",
      title: "System Ops & Lab",
      subtitle: "Chẩn đoán DB, Cấu hình & Sandbox N-Tier",
      protocol: "REST (HTTP)",
      accentHex: "#57534E",
      badgeClass:
        "border-stone-300/80 bg-stone-100 text-stone-800 dark:border-stone-700/70 dark:bg-stone-900/70 dark:text-stone-300"
    },
    {
      id: "crosscutting",
      order: 7,
      shortCode: "CC",
      title: "Cross-Cutting",
      subtitle: "Middleware, RateLimit, Security & DbContext",
      protocol: "Pipeline / DI",
      isCrossCutting: true,
      accentHex: "#334155",
      badgeClass:
        "border-slate-300/80 bg-slate-100 text-slate-800 dark:border-slate-700/70 dark:bg-slate-900/70 dark:text-slate-300"
    }
  ],
  nodes: [
    // ==================== V1: IDENTITY & ACCESS ====================
    {
      id: "ctrl_auth",
      label: "AuthController",
      subtitle: "/api/v1/auth",
      layer: "webapi",
      aspect: "identity",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/AuthController.cs",
      summary: "Tiếp nhận đăng ký, đăng nhập, xoay vòng Refresh Token, đăng xuất và hồ sơ /me.",
      responsibilities: [
        "Áp dụng [EnableRateLimiting(\"auth\")] chống brute-force trên login/register/refresh",
        "Chuyển đổi lỗi trùng tài khoản (409) và sai thông tin (401) sang RFC 7807 ProblemDetails",
        "Trích xuất UserId từ JWT Claims tại endpoint GET /api/v1/auth/me"
      ],
      highlights: ["RateLimit: 15 req/phút (Prod)", "RFC 7807", "Thin Controller"]
    },
    {
      id: "ctrl_users",
      label: "UsersController",
      subtitle: "/api/v1/users (Host)",
      layer: "webapi",
      aspect: "identity",
      kind: "controller",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/UsersController.cs",
      summary: "API quản trị người dùng dành riêng cho vai trò Host (phân quyền, khóa/mở khóa, xóa mềm).",
      responsibilities: [
        "Bảo vệ bằng [Authorize(Policy = RequireHost)]",
        "Cho phép đổi vai trò Audience / Presenter / Host và bật tắt IsActive",
        "Truyền currentUserId xuống Service để chặn quản trị viên tự khóa chính mình"
      ],
      highlights: ["Host-Only RBAC", "Admin Console API"]
    },
    {
      id: "svc_auth",
      label: "AuthService",
      subtitle: "IAuthService",
      layer: "application",
      aspect: "identity",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Services/AuthService.cs",
      summary: "Điều phối xác thực BCrypt, cấp JWT + Refresh Token Rotation và phát hiện Token Reuse Attack.",
      responsibilities: [
        "Đăng ký tài khoản trong Transaction (tạo User + lưu RefreshToken nguyên tử)",
        "Chống User Enumeration Attack khi sai username hoặc mật khẩu",
        "Phát hiện tái sử dụng token đã thu hồi và lập tức thu hồi toàn bộ phiên của user"
      ],
      highlights: ["Token Rotation", "Reuse Attack Detection", "Atomic Transaction"]
    },
    {
      id: "svc_users",
      label: "UserService",
      subtitle: "IUserService",
      layer: "application",
      aspect: "identity",
      kind: "service",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.Application/Services/UserService.cs",
      summary: "Xử lý nghiệp vụ quản trị tài khoản và chốt chặn an toàn tự bảo vệ tài khoản Host.",
      responsibilities: [
        "Cấm Host tự hạ quyền, tự vô hiệu hóa hoặc tự xóa mềm tài khoản đang đăng nhập",
        "Ánh xạ Entity User sang UserDto an toàn (không bao giờ lộ PasswordHash)"
      ],
      highlights: ["Self-Lockout Guard", "Safe DTO Projection"]
    },
    {
      id: "dom_user",
      label: "User & RefreshToken",
      subtitle: "Domain Entities + UserRole",
      layer: "domain",
      aspect: "identity",
      kind: "entity",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Domain/Entities/User.cs",
      summary: "Thực thể lõi định nghĩa danh tính, vai trò phân cấp và vòng đời Refresh Token.",
      responsibilities: [
        "UserRole enum: Audience (0), Presenter (1), Host (2)",
        "RefreshToken lưu TokenHash, ExpiresAt, IsRevoked, ReplacedByTokenHash"
      ],
      highlights: ["IAggregateRoot", "Soft Delete", "SHA-256 Token Hash"]
    },
    {
      id: "infra_security",
      label: "BCrypt & JwtTokenService",
      subtitle: "Security Adapters",
      layer: "infrastructure",
      aspect: "identity",
      kind: "adapter",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Security/JwtTokenService.cs",
      summary: "Hiện thực hóa băm mật khẩu BCrypt (workFactor 11), ký JWT HMAC-SHA256 và băm Refresh Token.",
      responsibilities: [
        "BCryptPasswordHasher tạo muối ngẫu nhiên và xác minh mật khẩu an toàn",
        "JwtTokenService gắn Claims (sub, email, role, department) với ClockSkew = 0"
      ],
      highlights: ["BCrypt wf=11", "RFC 7519 JWT", "Prod SecretKey Guard"]
    },
    {
      id: "repo_users",
      label: "User & Token Repos",
      subtitle: "EF Core Repositories",
      layer: "infrastructure",
      aspect: "identity",
      kind: "repository",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.Infrastructure/Repositories/UserRepository.cs",
      summary: "Truy vấn EF Core cho bảng Users và RefreshTokens (kèm thu hồi hàng loạt phiên).",
      responsibilities: [
        "Tra cứu theo Username/Email có chỉ mục Unique Index",
        "GetByTokenHashWithUserAsync và RevokeAllByUserIdAsync"
      ],
      highlights: ["Unique Indexes", "Batch Revoke"]
    },

    // ==================== V2: KNOWLEDGE TAXONOMY ====================
    {
      id: "ctrl_taxonomy",
      label: "Taxonomy Controllers",
      subtitle: "Topics / Aspects / Categories / Overview",
      layer: "webapi",
      aspect: "taxonomy",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/TopicsController.cs",
      summary: "Nhóm 4 REST Controllers cung cấp CRUD 3 cấp phân loại và API cây tri thức tổng quan.",
      responsibilities: [
        "GET công khai cho mọi độc giả; POST/PUT/DELETE giới hạn cho Host",
        "Trả cây 3 tầng kèm thống kê số bài viết tại /api/v1/taxonomy/overview"
      ],
      highlights: ["4 Controllers", "SEO Slugs", "Host Write Policy"]
    },
    {
      id: "svc_taxonomy",
      label: "TaxonomyService",
      subtitle: "Overview + SlugHelper",
      layer: "application",
      aspect: "taxonomy",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Services/TaxonomyService.cs",
      summary: "Điều phối CRUD Topic → Aspect → Category, sinh Slug tiếng Việt và Cascading Soft Delete.",
      responsibilities: [
        "SlugHelper dùng Unicode FormD bỏ dấu tiếng Việt & đổi đ → d thành kebab-case",
        "Xóa Topic mở Transaction xóa mềm đồng bộ toàn bộ Aspect và Category con",
        "TaxonomyOverviewService tổng hợp cây kèm ArticleCount từng chuyên mục"
      ],
      highlights: ["Cascading Soft Delete", "Unicode SlugHelper", "OrderIndex Sort"]
    },
    {
      id: "dom_taxonomy",
      label: "Topic → Aspect → Category",
      subtitle: "3-Tier Hierarchy Entities",
      layer: "domain",
      aspect: "taxonomy",
      kind: "entity",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Domain/Entities/Topic.cs",
      summary: "Bộ khung 3 tầng trên cùng của cây tri thức 4 cấp trong The Ecosystem.",
      responsibilities: [
        "Topic là Aggregate Root chứa danh sách Aspects",
        "Aspect chứa Categories; Category là nhánh trực tiếp chứa Articles"
      ],
      highlights: ["Unique Slug", "DeleteBehavior.Restrict"]
    },
    {
      id: "repo_taxonomy",
      label: "Taxonomy Repos & Catalog500",
      subtitle: "Repositories + KnowledgeCatalogSeeder",
      layer: "infrastructure",
      aspect: "taxonomy",
      kind: "repository",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Data/Seed/KnowledgeCatalogSeeder.cs",
      summary: "Truy vấn phân cấp EF Core và bộ nạp 7 Topic / 38 Aspect / 76 Category / 500 bài viết.",
      responsibilities: [
        "TopicRepository / AspectRepository / CategoryRepository tối ưu Include & AsSplitQuery",
        "KnowledgeCatalogSeeder nạp idempotent theo CLI --seed-catalog-500"
      ],
      highlights: ["AsSplitQuery()", "500 Balanced Articles", "Idempotent Seeder"]
    },

    // ==================== V3: CONTENT & PKM SYNC ====================
    {
      id: "ctrl_articles",
      label: "ArticlesController",
      subtitle: "/api/v1/articles",
      layer: "webapi",
      aspect: "content",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
      summary: "Điểm vào quản lý bài viết, phân trang X-Pagination, khử trùng view 15 phút, Like, Bundle & ZIP.",
      responsibilities: [
        "Chặn non-Host giả mạo AuthorId khi tạo bài; kiểm tra ArticleOwnerOrHost khi sửa",
        "Khử trùng lượt xem (View Dedupe 15 phút) bằng IMemoryCache",
        "Cung cấp GET /{id}/bundle (JSON) và GET /{id}/export-zip (application/zip)"
      ],
      highlights: ["X-Pagination Header", "View Dedupe 15m", "OwnerOrHost Policy"]
    },
    {
      id: "svc_articles",
      label: "ArticleService",
      subtitle: "MarkdownBlockExtractor + HashHelper",
      layer: "application",
      aspect: "content",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Services/ArticleService.cs",
      summary: "Lõi nghiệp vụ bài viết: ước lượng thời gian đọc, băm SHA-256, tách khối DOM và chống ghi đè.",
      responsibilities: [
        "Kiểm tra ConcurrencyToken -> ném ConcurrencyConflictException (HTTP 409) khi đụng độ",
        "MarkdownBlockExtractor tách heading/code/mermaid/math/table thành ArticleBlocks",
        "Tính ReadingTimeMinutes, ContentSha256, ToggleLike và tạo gói ecosystem://bundle"
      ],
      highlights: ["Optimistic Concurrency", "SHA-256", "AST Block IDs"]
    },
    {
      id: "svc_zip",
      label: "ArticleZipExportService",
      subtitle: "IArticleZipExportService",
      layer: "application",
      aspect: "content",
      kind: "service",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.Application/Services/ArticleZipExportService.cs",
      summary: "Đóng gói bài viết thành file .zip dự phòng khi máy người dùng chưa cài Desktop PKM.",
      responsibilities: [
        "Tạo tệp .md có YAML Frontmatter + article-bundle.json",
        "Thu gom ảnh/tệp cục bộ vào assets/ và viết lại đường dẫn tương đối ./assets/..."
      ],
      highlights: ["YAML Frontmatter", "Asset Rewrite", "Offline Fallback"]
    },
    {
      id: "dom_article",
      label: "Article & ArticleBlock",
      subtitle: "Aggregate Root + Concurrency",
      layer: "domain",
      aspect: "content",
      kind: "entity",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Domain/Entities/Article.cs",
      summary: "Thực thể bài viết Markdown cấp 4 cùng các khối ngữ nghĩa neo DOM cho Spotlight và CRDT.",
      responsibilities: [
        "Lưu MarkdownContent, ContentSha256, ConcurrencyToken, ViewCount, LikeCount, TagsJson",
        "ArticleBlock lưu BlockId, BlockType, SequenceOrder phục vụ đồng bộ Classroom"
      ],
      highlights: ["IsConcurrencyToken", "Block Anchors", "ArticleStatus"]
    },
    {
      id: "repo_articles",
      label: "ArticleRepository",
      subtitle: "EF Core LINQ & Split Queries",
      layer: "infrastructure",
      aspect: "content",
      kind: "repository",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
      summary: "Truy vấn lọc đa chiều, sắp xếp động, phân trang Skip/Take với AsNoTracking và AsSplitQuery.",
      responsibilities: [
        "Tải phân cấp Topic → Aspect → Category → Author & Blocks không gây Cartesian Explosion",
        "Giới hạn PageSize [1..50] bảo vệ hiệu năng CSDL"
      ],
      highlights: ["AsNoTracking()", "AsSplitQuery()", "Dynamic Sort"]
    },

    // ==================== V4: AUTOMATED INGESTION ====================
    {
      id: "ctrl_ingestion",
      label: "IngestionController",
      subtitle: "/api/v1/ingestion/youtube",
      layer: "webapi",
      aspect: "ingestion",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/IngestionController.cs",
      summary: "Tiếp nhận URL YouTube hoặc phụ đề thô, đẩy job vào hàng đợi và trả 202 Accepted ngay lập tức.",
      responsibilities: [
        "Trích xuất VideoId từ watch?v=, youtu.be/, shorts/, embed/, live/",
        "Cung cấp GET /api/v1/ingestion/tasks/{taskId} cho Frontend polling tiến độ"
      ],
      highlights: ["202 Accepted", "Async Polling"]
    },
    {
      id: "worker_youtube",
      label: "YouTubeIngestionWorker",
      subtitle: "BackgroundService",
      layer: "webapi",
      aspect: "ingestion",
      kind: "worker",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.WebAPI/Services/YouTubeIngestionWorker.cs",
      summary: "Consumer chạy nền đọc hàng đợi Channel<T>, trích xuất phụ đề và tạo bài viết Draft tự động.",
      responsibilities: [
        "Tạo DI Scope mới cho mỗi job để gọi Scoped IArticleService an toàn",
        "Cập nhật trạng thái Queued → Processing → Completed / Failed vào Task Store"
      ],
      highlights: ["Producer-Consumer", "Scoped DI in Worker"]
    },
    {
      id: "app_youtube_fmt",
      label: "YouTubeTranscriptFormatter",
      subtitle: "Channel & Task Store Ports",
      layer: "application",
      aspect: "ingestion",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Common/YouTubeTranscriptFormatter.cs",
      summary: "Phân tích phụ đề JSON3/XML/SRT/VTT, làm sạch thẻ HTML và gom đoạn có mốc thời gian [mm:ss].",
      responsibilities: [
        "Gom câu phụ đề theo khung thời gian 60s kèm deep-link nhảy thẳng tới đúng giây YouTube",
        "Định nghĩa hợp đồng IYouTubeTranscriptProvider, IYouTubeIngestionQueue, IIngestionTaskStore"
      ],
      highlights: ["JSON3/XML/SRT/VTT", "Timestamp Deep-Link"]
    },
    {
      id: "infra_youtube",
      label: "HttpYouTubeProvider & Channel",
      subtitle: "SSRF Guard + InMemory Queue",
      layer: "infrastructure",
      aspect: "ingestion",
      kind: "adapter",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Services/HttpYouTubeTranscriptProvider.cs",
      summary: "Tải phụ đề qua HttpClient có whitelist tên miền chống SSRF và triển khai hàng đợi Channel<T>.",
      responsibilities: [
        "IsAllowedCaptionUri chặn http://, loopback, 169.254.169.254 và tên miền ngoài YouTube/Google",
        "InMemoryYouTubeIngestionQueue + MemoryCacheIngestionTaskStore đệm trạng thái nhẹ"
      ],
      highlights: ["SSRF Whitelist", "Channel<T>", "15s HttpClient Timeout"]
    },

    // ==================== V5: FILE & ASSET STORAGE ====================
    {
      id: "ctrl_files",
      label: "FilesController",
      subtitle: "/api/v1/files",
      layer: "webapi",
      aspect: "files",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/FilesController.cs",
      summary: "API tải lên đơn lẻ/nhiều tệp (Partial Success), tải xuống, xóa tệp và xem giới hạn lưu trữ.",
      responsibilities: [
        "Áp dụng [EnableRateLimiting(\"upload\")] chống spam làm đầy đĩa",
        "Chuyển IFormFile sang FileUploadInput (Stream) để Application không phụ thuộc ASP.NET Core"
      ],
      highlights: ["RateLimit: 20 req/phút", "Partial Success"]
    },
    {
      id: "app_file_port",
      label: "IFileStorageService",
      subtitle: "FileStorageOptions & DTOs",
      layer: "application",
      aspect: "files",
      kind: "contract",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Interfaces/IFileStorageService.cs",
      summary: "Hợp đồng lưu trữ tệp và Options cấu hình giới hạn dung lượng, MIME, phần mở rộng.",
      responsibilities: [
        "MaxFileSizeBytes = 5MB, MaxRequestTotalBytes = 15MB, MaxFilesPerRequest = 5",
        "Định nghĩa FileUploadInput thuần Stream độc lập framework"
      ],
      highlights: ["5MB Limit", "Options Pattern"]
    },
    {
      id: "infra_files",
      label: "LocalFileStorageService",
      subtitle: "4-Layer Validation + Disk",
      layer: "infrastructure",
      aspect: "files",
      kind: "adapter",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Files/LocalFileStorageService.cs",
      summary: "Lưu trữ đĩa vật lý với hàng rào kiểm tra 4 lớp (Size, Ext, MIME, Magic Bytes) và chống Path Traversal.",
      responsibilities: [
        "Đọc 512 byte đầu kiểm tra chữ ký nhị phân (PNG/JPG/WEBP/GIF/PDF) chống giả mạo .exe",
        "Đổi tên Guid, tính SHA-256 bằng IncrementalHash khi ghi và chặn ../ khi tải/xóa"
      ],
      highlights: ["Magic Bytes", "Anti-Path Traversal", "Guid Naming"]
    },

    // ==================== V6: REALTIME CLASSROOM ====================
    {
      id: "ctrl_sessions",
      label: "SessionsController",
      subtitle: "/api/v1/sessions",
      layer: "webapi",
      aspect: "realtime",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/SessionsController.cs",
      summary: "REST API tạo phòng học (Passcode & thời hạn), tham gia phòng, điều khiển Spotlight và kết thúc phiên.",
      responsibilities: [
        "Tạo phòng gắn ArticleId/ArticleUrl, trả mã phòng & mật khẩu 6 ký tự",
        "Điều phối Spotlight, cấp quyền tương tác 60s và đóng phiên lưu xuống DB"
      ],
      highlights: ["RoomPasscode", "REST Persistence"]
    },
    {
      id: "hub_realtime",
      label: "Classroom & Collab Hubs",
      subtitle: "/hubs/classroom & /collaboration",
      layer: "webapi",
      aspect: "realtime",
      kind: "hub",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.WebAPI/Hubs/ClassroomHub.cs",
      summary: "Hai ASP.NET Core SignalR Hubs hỗ trợ song song JSON và MessagePack nhị phân độ trễ thấp.",
      responsibilities: [
        "ClassroomHub: Spotlight Mode, chuyển slide, Giơ tay (hoàn tác), cấp quyền 60s, Heartbeat",
        "CollaborationHub: Con trỏ tương đối [0..1] theo BlockId, chat nổi 8s, Yjs CRDT Binary Relay",
        "Chặn con trỏ Audience khi bật Spotlight mà chưa có CanInteract (Cursor Suppression)"
      ],
      highlights: ["MessagePack Binary", "Yjs CRDT Relay", "Cursor Suppression"]
    },
    {
      id: "worker_classroom",
      label: "Heartbeat & Sweeper Workers",
      subtitle: "2 BackgroundServices",
      layer: "webapi",
      aspect: "realtime",
      kind: "worker",
      slotIndex: 2,
      sourcePath: "src/Ecosystem.WebAPI/Services/ClassroomHeartbeatMonitorService.cs",
      summary: "Hai dịch vụ nền tự động dọn kết nối chết, thu hồi quyền 60s và đóng phòng học hết hạn.",
      responsibilities: [
        "ClassroomHeartbeatMonitorService: Quét mỗi 5s, đuổi kết nối mất tín hiệu > 30s & thu hồi quyền hết 60s",
        "ClassroomSessionSweeperService: Đóng phòng quá ExpiresAtUtc hoặc trống > 15 phút"
      ],
      highlights: ["30s Eviction", "60s Auto-Revoke", "Auto-Close Idle"]
    },
    {
      id: "svc_sessions",
      label: "ClassroomSessionService",
      subtitle: "Presence & Cache Contracts",
      layer: "application",
      aspect: "realtime",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
      summary: "Quản trị vòng đời phòng học bền vững, kiểm tra mật khẩu, thời hạn và quyền tương tác.",
      responsibilities: [
        "Tách slug từ ArticleUrl khi tạo phòng; sinh RoomCode và RoomPasscode an toàn",
        "Kiểm tra trạng thái Active & ExpiresAtUtc trước khi cho học viên Join"
      ],
      highlights: ["15–480m Expiry", "Passcode Check"]
    },
    {
      id: "dom_classroom",
      label: "ClassroomSession",
      subtitle: "& SessionParticipant",
      layer: "domain",
      aspect: "realtime",
      kind: "entity",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Domain/Entities/ClassroomSession.cs",
      summary: "Thực thể phiên phòng học trực tuyến và danh sách thành viên kèm thời hạn quyền tương tác.",
      responsibilities: [
        "Lưu RoomCode, RoomPasscode, IsSpotlightActive, ActiveBlockId, ExpiresAtUtc",
        "SessionParticipant theo dõi Role, CanInteract và PermissionExpiresAtUtc"
      ],
      highlights: ["SessionStatus", "Permission TTL"]
    },
    {
      id: "repo_sessions",
      label: "SessionRepo & PresenceCache",
      subtitle: "EF Core + IMemoryCache",
      layer: "infrastructure",
      aspect: "realtime",
      kind: "repository",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Repositories/ClassroomSessionRepository.cs",
      summary: "Kết hợp lưu bền vững phiên học qua EF Core với bộ đệm trạng thái con trỏ/CRDT trên RAM.",
      responsibilities: [
        "ClassroomSessionRepository tải phiên kèm danh sách Participants & Host",
        "MemoryCachePresenceService giữ con trỏ (Sliding TTL 30s) & delta Yjs CRDT"
      ],
      highlights: ["Sliding TTL 30s", "RAM Yjs Buffer"]
    },

    // ==================== V7: SYSTEM OPS & LAB ====================
    {
      id: "ctrl_ops",
      label: "Ops & Lab Controllers",
      subtitle: "Config / Diagnostics / Students",
      layer: "webapi",
      aspect: "ops",
      kind: "controller",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Controllers/DiagnosticsController.cs",
      summary: "Nhóm API giám sát sức khỏe DB, kiểm tra cấu hình môi trường, DI Lifetimes và CRUD mẫu Student.",
      responsibilities: [
        "GET /health kiểm tra sống còn của dịch vụ",
        "DiagnosticsController kiểm tra kết nối DB, danh sách Migrations & đếm bảng",
        "StudentsController minh họa luồng CRUD N-Tier chuẩn cho thực hành"
      ],
      highlights: ["/health", "DI Lifetime Demo", "DB Diagnostics"]
    },
    {
      id: "svc_ops",
      label: "Student & Lifetime Services",
      subtitle: "IDatabaseDiagnosticsService",
      layer: "application",
      aspect: "ops",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Services/StudentService.cs",
      summary: "Dịch vụ nghiệp vụ mẫu Student và kiểm chứng 3 vòng đời DI (Transient, Scoped, Singleton).",
      responsibilities: [
        "StudentService tách bạch hoàn toàn khỏi EF Core thông qua IUnitOfWork",
        "LifetimeServices chứng minh vòng đời DI trên từng HTTP request"
      ],
      highlights: ["Transient/Scoped/Singleton", "N-Tier Reference"]
    },
    {
      id: "dom_student",
      label: "BaseEntity & Student",
      subtitle: "ApiResponse<T> Envelope",
      layer: "domain",
      aspect: "ops",
      kind: "entity",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Domain/Common/BaseEntity.cs",
      summary: "Nền tảng dùng chung cho mọi thực thể (Id, CreatedAt, UpdatedAt, IsDeleted) và khung ApiResponse.",
      responsibilities: [
        "BaseEntity chuẩn hóa Audit & Soft Delete trên toàn bộ 10 bảng",
        "ApiResponse<T> bọc phản hồi thành công đồng nhất cho mọi endpoint"
      ],
      highlights: ["BaseEntity", "ApiResponse<T>"]
    },
    {
      id: "infra_diag",
      label: "Diagnostics & DatabaseSeeder",
      subtitle: "Startup Migrate + Seed",
      layer: "infrastructure",
      aspect: "ops",
      kind: "adapter",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Data/Seed/DatabaseSeeder.cs",
      summary: "Thực thi chẩn đoán EF Core và tự động khởi tạo dữ liệu mẫu nền tảng khi khởi động Dev.",
      responsibilities: [
        "DatabaseDiagnosticsService đọc AppliedMigrations và đếm bản ghi từng bảng",
        "DatabaseSeeder khởi tạo 3 tài khoản mẫu (Host/Presenter/Audience), 6 bài viết & 2 phòng học"
      ],
      highlights: ["Auto-Migration Dev", "SeedInitialDataAsync"]
    },

    // ==================== CROSS-CUTTING ASPECTS ====================
    {
      id: "cc_pipeline",
      label: "HTTP Middleware Pipeline",
      subtitle: "Forwarded → Exception → Headers → Timing",
      layer: "webapi",
      aspect: "crosscutting",
      kind: "middleware",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.WebAPI/Extensions/ApplicationBuilderExtensions.cs",
      summary: "Chuỗi Middleware bọc toàn bộ HTTP Request: Proxy IP, RFC 7807 Error, OWASP Headers, Log & Timing.",
      responsibilities: [
        "UseForwardedHeaders giải mã IP/Scheme thật sau Nginx/Cloudflare",
        "GlobalExceptionMiddleware chuyển mọi ngoại lệ thành RFC 7807 (ẩn stack trace ở Prod)",
        "SecurityHeadersMiddleware gắn nosniff, DENY, CSP; RequestTiming cảnh báo chậm > 500ms"
      ],
      highlights: ["OWASP Headers", "RFC 7807", "X-Request-Id"]
    },
    {
      id: "cc_ratelimit",
      label: "RateLimiter, CORS & AuthZ",
      subtitle: "WWW Hardening + Policies",
      layer: "webapi",
      aspect: "crosscutting",
      kind: "middleware",
      slotIndex: 1,
      sourcePath: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
      summary: "Lớp phòng thủ biên chống Brute-Force/DoS (429 ProblemDetails), CORS theo môi trường và Policy Auth.",
      responsibilities: [
        "ASP.NET Core RateLimiter: phân vùng IP cho global, auth và upload",
        "JWT Bearer hỗ trợ ?access_token=... cho /hubs/* + Fail-fast nếu Production dùng SecretKey mẫu",
        "Resource-based Policy: ArticleOwnerOrHostHandler & MinimumAgeHandler"
      ],
      highlights: ["429 + Retry-After", "Prod Secret Guard", "Policy Handlers"]
    },
    {
      id: "cc_options",
      label: "Options Pattern & AutoMapper",
      subtitle: "ValidateOnStart + AuthConstants",
      layer: "application",
      aspect: "crosscutting",
      kind: "contract",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Common/RateLimitingOptions.cs",
      summary: "Cấu hình Strongly-Typed kiểm lỗi ngay lúc khởi động và ánh xạ Entity ↔ DTO tập trung.",
      responsibilities: [
        "ValidateDataAnnotations().ValidateOnStart() cho FileStorage, CORS, RateLimiting, Observability",
        "MappingProfile ánh xạ toàn bộ thực thể sang DTO an toàn"
      ],
      highlights: ["Fail-Fast Config", "AutoMapper Profile"]
    },
    {
      id: "cc_uow_contract",
      label: "IUnitOfWork & Exceptions",
      subtitle: "IRepository<T> + DomainException",
      layer: "domain",
      aspect: "crosscutting",
      kind: "contract",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Domain/Interfaces/IUnitOfWork.cs",
      summary: "Hợp đồng trừu tượng đảo ngược phụ thuộc giữa tầng Application và Infrastructure.",
      responsibilities: [
        "IUnitOfWork gom toàn bộ 8 Repository + quản lý Transaction (Begin/Commit/Rollback)",
        "DomainException, EntityNotFoundException, ConcurrencyConflictException"
      ],
      highlights: ["Dependency Inversion", "Unit of Work"]
    },
    {
      id: "cc_dbcontext",
      label: "ApplicationDbContext & UoW",
      subtitle: "EF Core 8 (SQLite / SQL Server)",
      layer: "infrastructure",
      aspect: "crosscutting",
      kind: "repository",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
      summary: "Trung tâm lưu trữ EF Core hỗ trợ song song SQLite (Dev) và SQL Server 2022 (Production).",
      responsibilities: [
        "Global Query Filter tự động lọc !IsDeleted trên mọi bảng",
        "Tự động điền CreatedAt / UpdatedAt và áp dụng 10 lớp Fluent API Configurations"
      ],
      highlights: ["Global Soft Delete", "SQLite + SQL Server 2022", "4 Migrations"]
    }
  ],
  edges: [
    // ==================== RUNTIME EDGES ====================
    // Cross-cutting intercepts
    { id: "e_cc_pipe_rate", source: "cc_pipeline", target: "cc_ratelimit", relation: "intercepts", direction: "runtime", label: "Middleware → Guard", crossCutting: true },
    { id: "e_cc_rate_auth", source: "cc_ratelimit", target: "ctrl_auth", relation: "guards", direction: "runtime", label: "Auth RateLimit (15/m)", crossCutting: true },
    { id: "e_cc_rate_articles", source: "cc_ratelimit", target: "ctrl_articles", relation: "guards", direction: "runtime", label: "JWT + OwnerOrHost", crossCutting: true },
    { id: "e_cc_rate_files", source: "cc_ratelimit", target: "ctrl_files", relation: "guards", direction: "runtime", label: "Upload RateLimit", crossCutting: true },
    { id: "e_cc_rate_sessions", source: "cc_ratelimit", target: "ctrl_sessions", relation: "guards", direction: "runtime", label: "JWT Policy", crossCutting: true },
    { id: "e_cc_rate_hub", source: "cc_ratelimit", target: "hub_realtime", relation: "guards", direction: "runtime", label: "JWT ?access_token", crossCutting: true },
    { id: "e_cc_rate_users", source: "cc_ratelimit", target: "ctrl_users", relation: "guards", direction: "runtime", label: "RequireHost", crossCutting: true },
    { id: "e_cc_rate_taxonomy", source: "cc_ratelimit", target: "ctrl_taxonomy", relation: "guards", direction: "runtime", label: "RequireHost", crossCutting: true },

    // V1 Identity runtime
    { id: "e_auth_ctrl_svc", source: "ctrl_auth", target: "svc_auth", relation: "invokes", direction: "runtime", label: "IAuthService" },
    { id: "e_users_ctrl_svc", source: "ctrl_users", target: "svc_users", relation: "invokes", direction: "runtime", label: "IUserService" },
    { id: "e_auth_svc_sec", source: "svc_auth", target: "infra_security", relation: "delegates", direction: "runtime", label: "BCrypt + JWT" },
    { id: "e_auth_svc_repo", source: "svc_auth", target: "repo_users", relation: "persists", direction: "runtime", label: "User & RefreshToken" },
    { id: "e_users_svc_repo", source: "svc_users", target: "repo_users", relation: "persists", direction: "runtime", label: "Update Role/Active" },
    { id: "e_auth_svc_dom", source: "svc_auth", target: "dom_user", relation: "invokes", direction: "runtime", label: "Tạo User/Token" },
    { id: "e_repo_users_db", source: "repo_users", target: "cc_dbcontext", relation: "persists", direction: "runtime", label: "Transaction Commit", crossCutting: true },

    // V2 Taxonomy runtime
    { id: "e_tax_ctrl_svc", source: "ctrl_taxonomy", target: "svc_taxonomy", relation: "invokes", direction: "runtime", label: "ITaxonomyService" },
    { id: "e_tax_svc_dom", source: "svc_taxonomy", target: "dom_taxonomy", relation: "invokes", direction: "runtime", label: "Topic/Aspect/Category" },
    { id: "e_tax_svc_repo", source: "svc_taxonomy", target: "repo_taxonomy", relation: "persists", direction: "runtime", label: "CRUD & Soft Delete" },
    { id: "e_repo_tax_db", source: "repo_taxonomy", target: "cc_dbcontext", relation: "persists", direction: "runtime", label: "Begin/Commit Tx", crossCutting: true },

    // V3 Content runtime
    { id: "e_art_ctrl_svc", source: "ctrl_articles", target: "svc_articles", relation: "invokes", direction: "runtime", label: "IArticleService" },
    { id: "e_art_ctrl_zip", source: "ctrl_articles", target: "svc_zip", relation: "invokes", direction: "runtime", label: "ExportArticleZipAsync" },
    { id: "e_art_svc_dom", source: "svc_articles", target: "dom_article", relation: "invokes", direction: "runtime", label: "Article + Blocks + SHA256" },
    { id: "e_art_svc_repo", source: "svc_articles", target: "repo_articles", relation: "persists", direction: "runtime", label: "IArticleRepository" },
    { id: "e_zip_svc_art", source: "svc_zip", target: "svc_articles", relation: "delegates", direction: "runtime", label: "GetBundleByIdAsync" },
    { id: "e_zip_svc_files", source: "svc_zip", target: "infra_files", relation: "delegates", direction: "runtime", label: "Đọc assets cục bộ" },
    { id: "e_repo_art_db", source: "repo_articles", target: "cc_dbcontext", relation: "persists", direction: "runtime", label: "SaveChanges + SplitQuery", crossCutting: true },

    // V4 Ingestion runtime
    { id: "e_ing_ctrl_queue", source: "ctrl_ingestion", target: "infra_youtube", relation: "enqueues", direction: "runtime", label: "Channel.WriteAsync (202)" },
    { id: "e_ing_worker_queue", source: "worker_youtube", target: "infra_youtube", relation: "delegates", direction: "runtime", label: "Dequeue + Fetch SSRF-Safe" },
    { id: "e_ing_worker_fmt", source: "worker_youtube", target: "app_youtube_fmt", relation: "invokes", direction: "runtime", label: "Format [mm:ss] MD" },
    { id: "e_ing_worker_art", source: "worker_youtube", target: "svc_articles", relation: "invokes", direction: "runtime", label: "CreateAsync (Draft)" },

    // V5 Files runtime
    { id: "e_files_ctrl_port", source: "ctrl_files", target: "app_file_port", relation: "invokes", direction: "runtime", label: "IFileStorageService" },
    { id: "e_files_port_infra", source: "app_file_port", target: "infra_files", relation: "delegates", direction: "runtime", label: "Magic Bytes + Disk I/O" },

    // V6 Realtime runtime
    { id: "e_sess_ctrl_svc", source: "ctrl_sessions", target: "svc_sessions", relation: "invokes", direction: "runtime", label: "IClassroomSessionService" },
    { id: "e_sess_svc_dom", source: "svc_sessions", target: "dom_classroom", relation: "invokes", direction: "runtime", label: "Session + Participant" },
    { id: "e_sess_svc_repo", source: "svc_sessions", target: "repo_sessions", relation: "persists", direction: "runtime", label: "Save Session DB" },
    { id: "e_sess_svc_art", source: "svc_sessions", target: "svc_articles", relation: "delegates", direction: "runtime", label: "Gắn Article / Slug" },
    { id: "e_hub_cache", source: "hub_realtime", target: "repo_sessions", relation: "broadcasts", direction: "runtime", label: "Presence + Yjs RAM" },
    { id: "e_hub_svc", source: "hub_realtime", target: "svc_sessions", relation: "invokes", direction: "runtime", label: "Verify Spotlight/Role" },
    { id: "e_worker_cr_hub", source: "worker_classroom", target: "hub_realtime", relation: "broadcasts", direction: "runtime", label: "Evict 30s / Revoke 60s" },
    { id: "e_worker_cr_svc", source: "worker_classroom", target: "svc_sessions", relation: "invokes", direction: "runtime", label: "Sweep Expired/Idle" },
    { id: "e_repo_sess_db", source: "repo_sessions", target: "cc_dbcontext", relation: "persists", direction: "runtime", label: "EF Core Persistence", crossCutting: true },

    // V7 Ops & Seeder runtime
    { id: "e_ops_ctrl_svc", source: "ctrl_ops", target: "svc_ops", relation: "invokes", direction: "runtime", label: "Student / Diagnostics" },
    { id: "e_ops_svc_diag", source: "svc_ops", target: "infra_diag", relation: "delegates", direction: "runtime", label: "Migrations & Counts" },
    { id: "e_diag_seed_tax", source: "infra_diag", target: "repo_taxonomy", relation: "invokes", direction: "runtime", label: "SeedCatalog500Async" },
    { id: "e_diag_db", source: "infra_diag", target: "cc_dbcontext", relation: "persists", direction: "runtime", label: "MigrateAsync + Seed", crossCutting: true },

    // ==================== STATIC DEPENDENCY EDGES (CLEAN ARCHITECTURE RULE) ====================
    { id: "s_web_app_auth", source: "ctrl_auth", target: "svc_auth", relation: "depends_on", direction: "static", label: "WebAPI → App" },
    { id: "s_web_app_tax", source: "ctrl_taxonomy", target: "svc_taxonomy", relation: "depends_on", direction: "static", label: "WebAPI → App" },
    { id: "s_web_app_art", source: "ctrl_articles", target: "svc_articles", relation: "depends_on", direction: "static", label: "WebAPI → App" },
    { id: "s_web_app_files", source: "ctrl_files", target: "app_file_port", relation: "depends_on", direction: "static", label: "WebAPI → App" },
    { id: "s_web_app_sess", source: "ctrl_sessions", target: "svc_sessions", relation: "depends_on", direction: "static", label: "WebAPI → App" },
    { id: "s_web_app_ops", source: "ctrl_ops", target: "svc_ops", relation: "depends_on", direction: "static", label: "WebAPI → App" },

    { id: "s_app_dom_user", source: "svc_auth", target: "dom_user", relation: "depends_on", direction: "static", label: "App → Domain" },
    { id: "s_app_dom_tax", source: "svc_taxonomy", target: "dom_taxonomy", relation: "depends_on", direction: "static", label: "App → Domain" },
    { id: "s_app_dom_art", source: "svc_articles", target: "dom_article", relation: "depends_on", direction: "static", label: "App → Domain" },
    { id: "s_app_dom_sess", source: "svc_sessions", target: "dom_classroom", relation: "depends_on", direction: "static", label: "App → Domain" },
    { id: "s_app_dom_ops", source: "svc_ops", target: "dom_student", relation: "depends_on", direction: "static", label: "App → Domain" },
    { id: "s_app_dom_uow", source: "cc_options", target: "cc_uow_contract", relation: "depends_on", direction: "static", label: "App → IUnitOfWork", crossCutting: true },

    // Infrastructure points UP (Dependency Inversion) to Domain & Application!
    { id: "s_inf_impl_sec", source: "infra_security", target: "svc_auth", relation: "implements", direction: "static", label: "Implements IJwt/IHasher" },
    { id: "s_inf_impl_user", source: "repo_users", target: "dom_user", relation: "implements", direction: "static", label: "Implements IUserRepo" },
    { id: "s_inf_impl_tax", source: "repo_taxonomy", target: "dom_taxonomy", relation: "implements", direction: "static", label: "Implements ITaxonomyRepo" },
    { id: "s_inf_impl_art", source: "repo_articles", target: "dom_article", relation: "implements", direction: "static", label: "Implements IArticleRepo" },
    { id: "s_inf_impl_yt", source: "infra_youtube", target: "app_youtube_fmt", relation: "implements", direction: "static", label: "Implements Queue/Provider" },
    { id: "s_inf_impl_file", source: "infra_files", target: "app_file_port", relation: "implements", direction: "static", label: "Implements IFileStorage" },
    { id: "s_inf_impl_sess", source: "repo_sessions", target: "dom_classroom", relation: "implements", direction: "static", label: "Implements ISessionRepo" },
    { id: "s_inf_impl_uow", source: "cc_dbcontext", target: "cc_uow_contract", relation: "implements", direction: "static", label: "Implements IUnitOfWork", crossCutting: true }
  ],
  flows: [
    // ==================== TAB 1: USE CASES (GROUPED BY ACTOR) ====================
    {
      id: "uc_register_login",
      code: "UC-01",
      category: "use_case",
      aspect: "identity",
      actor: "Guest",
      name: "Đăng ký & Đăng nhập cấp JWT + Refresh Token",
      summary: "Người dùng mới đăng ký hoặc đăng nhập qua cổng bảo vệ RateLimit, băm BCrypt và nhận cặp Token nguyên tử.",
      steps: [
        { order: 1, edgeId: "e_cc_pipe_rate", action: "Request đi qua Middleware Pipeline (RequestId, OWASP Headers, Timing).", payload: "POST /api/v1/auth/register | login" },
        { order: 2, edgeId: "e_cc_rate_auth", action: "Auth RateLimiter kiểm tra ngưỡng 15 req/phút/IP (Production).", payload: "Partition: auth:{clientIp}" },
        { order: 3, edgeId: "e_auth_ctrl_svc", action: "AuthController gọi IAuthService sau khi validate ModelState.", payload: "UserRegisterDto | LoginRequestDto" },
        { order: 4, edgeId: "e_auth_svc_sec", action: "Băm/xác minh mật khẩu bằng BCrypt (workFactor 11) và ký JWT.", payload: "HMAC-SHA256 + SHA256(refreshToken)" },
        { order: 5, edgeId: "e_auth_svc_dom", action: "Khởi tạo thực thể User (Audience) & RefreshToken hợp lệ 7 ngày.", payload: "UserRole.Audience, IsRevoked = false" },
        { order: 6, edgeId: "e_auth_svc_repo", action: "Ghi User và RefreshToken vào Repository.", payload: "IUserRepository + IRefreshTokenRepository" },
        { order: 7, edgeId: "e_repo_users_db", action: "Commit Transaction xuống EF Core (SQLite / SQL Server 2022).", payload: "201 Created / 200 OK { accessToken, refreshToken }" }
      ]
    },
    {
      id: "uc_browse_read_article",
      code: "UC-02",
      category: "use_case",
      aspect: "content",
      actor: "Guest",
      name: "Duyệt Cây Tri Thức 4 cấp & Đọc bài viết (View Dedupe)",
      summary: "Độc giả mở mục lục 4 tầng, đọc bài viết Markdown giàu định dạng có chống đếm lượt xem ảo 15 phút.",
      steps: [
        { order: 1, edgeId: "e_tax_ctrl_svc", action: "Tải cây phân loại 3 tầng Topic → Aspect → Category kèm số bài viết.", payload: "GET /api/v1/taxonomy/overview" },
        { order: 2, edgeId: "e_tax_svc_repo", action: "Truy vấn cây Taxonomy bằng AsNoTracking và AsSplitQuery.", payload: "7 Topics · 38 Aspects · 76 Categories" },
        { order: 3, edgeId: "e_art_ctrl_svc", action: "ArticlesController kiểm tra IMemoryCache khử trùng view 15 phút rồi gọi GetBySlugAsync.", payload: "GET /api/v1/articles/slug/{slug}?trackView=true" },
        { order: 4, edgeId: "e_art_svc_repo", action: "Lấy chi tiết bài viết kèm Breadcrumbs 4 cấp và danh sách ArticleBlocks.", payload: "ArticleDetailResponseDto" },
        { order: 5, edgeId: "e_repo_art_db", action: "Đọc dữ liệu qua Global Query Filter (!IsDeleted) và trả JSON chuẩn.", payload: "200 OK + ApiResponse<ArticleDetailResponseDto>" }
      ]
    },
    {
      id: "uc_author_article",
      code: "UC-03",
      category: "use_case",
      aspect: "content",
      actor: "Presenter",
      name: "Soạn thảo & Xuất bản bài viết Markdown",
      summary: "Giảng viên tạo bài viết mới; hệ thống tự động sinh Slug, băm SHA-256 và bóc tách các khối ArticleBlock.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_articles", action: "Kiểm tra JWT Bearer và Policy RequireContentCreator (Host/Presenter).", payload: "Authorization: Bearer <jwt>" },
        { order: 2, edgeId: "e_art_ctrl_svc", action: "ArticlesController ép AuthorId = currentUserId (chống giả mạo) và gọi CreateAsync.", payload: "POST /api/v1/articles (ArticleCreateDto)" },
        { order: 3, edgeId: "e_art_svc_dom", action: "Sinh Slug SEO, tính ReadingTime, băm ContentSha256, sinh ConcurrencyToken & tách ArticleBlocks.", payload: "MarkdownBlockExtractor.ExtractBlocks()" },
        { order: 4, edgeId: "e_art_svc_repo", action: "Lưu Article cùng toàn bộ ArticleBlocks qua IArticleRepository.", payload: "Article + ICollection<ArticleBlock>" },
        { order: 5, edgeId: "e_repo_art_db", action: "EF Core lưu nguyên tử vào bảng Articles & ArticleBlocks.", payload: "201 Created + Location Header" }
      ]
    },
    {
      id: "uc_pkm_sync_zip",
      code: "UC-04",
      category: "use_case",
      aspect: "content",
      actor: "Audience",
      name: "Đồng bộ PKM (ecosystem://bundle) & Xuất tệp ZIP",
      summary: "Người học xuất bài viết thành gói dữ liệu tự chứa hoặc file .zip kèm ảnh đính kèm để lưu ngoại tuyến.",
      steps: [
        { order: 1, edgeId: "e_art_ctrl_zip", action: "Client bấm Xuất ZIP; ArticlesController ủy quyền cho IArticleZipExportService.", payload: "GET /api/v1/articles/{id}/export-zip" },
        { order: 2, edgeId: "e_zip_svc_art", action: "Lấy gói ecosystem://bundle (Markdown, CategoryPath, SHA-256, Blocks, Attachments).", payload: "GetBundleByIdAsync(id, baseUrl)" },
        { order: 3, edgeId: "e_art_svc_repo", action: "Đọc bài viết và cây phân cấp từ CSDL.", payload: "ArticleRepository.GetByIdWithHierarchyAsync" },
        { order: 4, edgeId: "e_zip_svc_files", action: "Đọc các tệp ảnh cục bộ từ đĩa, đóng gói vào thư mục assets/ và viết lại link ./assets/...", payload: "application/zip (YAML Frontmatter + bundle.json)" }
      ]
    },
    {
      id: "uc_secure_upload",
      code: "UC-05",
      category: "use_case",
      aspect: "files",
      actor: "Presenter",
      name: "Tải lên tệp đính kèm an toàn 4 lớp (Magic Bytes)",
      summary: "Người dùng tải ảnh minh họa hoặc tài liệu lên hệ thống qua hàng rào bảo mật 4 tầng.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_files", action: "Kiểm tra JWT [Authorize] và Upload RateLimiter (20 req/phút Prod).", payload: "POST /api/v1/files/upload (multipart/form-data)" },
        { order: 2, edgeId: "e_files_ctrl_port", action: "FilesController chuyển IFormFile thành FileUploadInput thuần Stream.", payload: "Stream + FileName + ContentType + Length" },
        { order: 3, edgeId: "e_files_port_infra", action: "Kiểm tra 4 lớp (<=5MB, Ext, MIME, Magic Bytes 512B), đổi tên Guid & tính SHA-256.", payload: "201 Created { storedFileName, sha256, url }" }
      ]
    },
    {
      id: "uc_youtube_ingest",
      code: "UC-06",
      category: "use_case",
      aspect: "ingestion",
      actor: "Presenter",
      name: "Nạp video YouTube thành bài viết Markdown",
      summary: "Giảng viên dán link YouTube, nhận 202 Accepted ngay lập tức và theo dõi Worker tạo bài viết nháp.",
      steps: [
        { order: 1, edgeId: "e_ing_ctrl_queue", action: "IngestionController tách VideoId, tạo TaskId (Queued) và đẩy vào Channel<T>.", payload: "POST /api/v1/ingestion/youtube → 202 Accepted" },
        { order: 2, edgeId: "e_ing_worker_queue", action: "YouTubeIngestionWorker nhận job và tải phụ đề qua HttpClient (có SSRF Whitelist).", payload: "IsAllowedCaptionUri(captionUrl) == true" },
        { order: 3, edgeId: "e_ing_worker_fmt", action: "Làm sạch XML/JSON3 và định dạng Markdown có mốc thời gian [mm:ss].", payload: "YouTubeTranscriptFormatter.FormatMarkdown()" },
        { order: 4, edgeId: "e_ing_worker_art", action: "Gọi IArticleService tạo bài viết nháp (Draft) và đánh dấu Task Completed.", payload: "Status = Completed, articleId & articleSlug" }
      ]
    },
    {
      id: "uc_classroom_spotlight",
      code: "UC-07",
      category: "use_case",
      aspect: "realtime",
      actor: "Presenter",
      name: "Mở phòng học, Tham gia Passcode & Spotlight 60s",
      summary: "Giảng viên mở phòng học gắn bài viết, học viên vào bằng mật khẩu và đồng bộ góc nhìn Spotlight thời gian thực.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_sessions", action: "Xác thực JWT và Policy RequireContentCreator để tạo phiên học.", payload: "POST /api/v1/sessions (RoomPasscode, Duration)" },
        { order: 2, edgeId: "e_sess_ctrl_svc", action: "SessionsController gọi ClassroomSessionService khởi tạo phòng học.", payload: "CreateSessionDto" },
        { order: 3, edgeId: "e_sess_svc_art", action: "Xác minh ArticleId hoặc tách slug từ ArticleUrl để gắn tài liệu giảng dạy.", payload: "IArticleService.GetBySlugAsync()" },
        { order: 4, edgeId: "e_sess_svc_repo", action: "Lưu ClassroomSession & Host Participant xuống CSDL.", payload: "RoomCode (VD: NET801) + Passcode 6 ký tự" },
        { order: 5, edgeId: "e_cc_rate_hub", action: "Giảng viên & học viên kết nối SignalR WebSocket kèm ?access_token=...", payload: "WSS /hubs/classroom (MessagePack)" },
        { order: 6, edgeId: "e_hub_cache", action: "Bật Spotlight (ActiveBlockId) & cấp quyền tương tác 60s phát tán tức thì tới cả phòng.", payload: "SpotlightModeChanged & InteractivePermissionUpdated" }
      ]
    },
    {
      id: "uc_host_admin_cascade",
      code: "UC-08",
      category: "use_case",
      aspect: "taxonomy",
      actor: "Host",
      name: "Quản trị tài khoản & Xóa mềm theo tầng Taxonomy",
      summary: "Quản trị viên Host phân quyền người dùng (chặn tự khóa mình) và xóa mềm Topic đồng bộ các nhánh con.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_users", action: "Xác thực JWT bắt buộc vai trò Host ([Authorize(Policy = RequireHost)]).", payload: "PATCH /api/v1/users/{id}/role" },
        { order: 2, edgeId: "e_users_ctrl_svc", action: "UsersController truyền currentUserId xuống UserService.", payload: "Kiểm tra cấm tự hạ quyền/tự khóa" },
        { order: 3, edgeId: "e_users_svc_repo", action: "Cập nhật Role/IsActive xuống UserRepository.", payload: "UserRole: Audience → Presenter" },
        { order: 4, edgeId: "e_cc_rate_taxonomy", action: "Host gọi xóa mềm một Topic gốc kèm kiểm soát phân quyền.", payload: "DELETE /api/v1/topics/{id}" },
        { order: 5, edgeId: "e_tax_ctrl_svc", action: "TaxonomyService mở Transaction xóa mềm đồng loạt Topic → Aspects → Categories.", payload: "Cascading Soft Delete (IsDeleted = true)" },
        { order: 6, edgeId: "e_repo_tax_db", action: "Commit Transaction nguyên tử (Rollback nếu bất kỳ cấp nào lỗi).", payload: "204 No Content" }
      ]
    },

    // ==================== TAB 2: SEQUENCE FLOWS (TECHNICAL & SYSTEM WORKERS) ====================
    {
      id: "seq_www_pipeline",
      code: "SEQ-01",
      category: "sequence",
      aspect: "crosscutting",
      actor: "System",
      name: "Chuỗi Middleware & Gia cố bảo mật Internet (www)",
      summary: "Hành trình bảo vệ mọi HTTP request trước khi chạm tới Controller: Proxy IP → Exception → OWASP Headers → RateLimit.",
      steps: [
        { order: 1, edgeId: "e_cc_pipe_rate", action: "ForwardedHeaders giải mã IP thật → GlobalException bọc pipeline → SecurityHeaders gắn OWASP Headers → Logging & Timing (>500ms).", payload: "X-Request-Id, X-Content-Type-Options: nosniff, X-Frame-Options: DENY" },
        { order: 2, edgeId: "e_cc_rate_auth", action: "CORS kiểm tra AllowedOrigins → RateLimiter kiểm tra ngưỡng IP (vượt trả 429 + Retry-After).", payload: "429 application/problem+json (RFC 7807)" },
        { order: 3, edgeId: "e_auth_ctrl_svc", action: "Chỉ các request hợp lệ, sạch sẽ và đúng hạn mức mới được phép đi vào tầng nghiệp vụ.", payload: "Controller → Application Service" }
      ]
    },
    {
      id: "seq_token_reuse",
      code: "SEQ-02",
      category: "sequence",
      aspect: "identity",
      actor: "System",
      name: "Refresh Token Rotation & Chặn Token Reuse Attack",
      summary: "Phát hiện kẻ tấn công dùng lại Refresh Token đã bị thu hồi và lập tức vô hiệu hóa toàn bộ phiên của nạn nhân.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_auth", action: "Client gửi Refresh Token qua endpoint POST /api/v1/auth/refresh (có RateLimit).", payload: "{ refreshToken }" },
        { order: 2, edgeId: "e_auth_ctrl_svc", action: "AuthController gọi RefreshTokenAsync.", payload: "IAuthService.RefreshTokenAsync()" },
        { order: 3, edgeId: "e_auth_svc_sec", action: "Băm SHA-256 chuỗi refreshToken đầu vào để đối chiếu an toàn.", payload: "HashRefreshToken(rawToken)" },
        { order: 4, edgeId: "e_auth_svc_repo", action: "Truy vấn bản ghi token; nếu IsRevoked == true → kích hoạt RevokeAllByUserIdAsync!", payload: "Reuse Attack Detected → Thu hồi toàn bộ phiên" },
        { order: 5, edgeId: "e_repo_users_db", action: "Lưu trạng thái thu hồi khẩn cấp (hoặc xoay vòng cặp token mới nếu hợp lệ).", payload: "401 Unauthorized (Reuse) | 200 OK (Rotated)" }
      ]
    },
    {
      id: "seq_optimistic_concurrency",
      code: "SEQ-03",
      category: "sequence",
      aspect: "content",
      actor: "System",
      name: "Cập nhật bài viết chống ghi đè (Optimistic Concurrency)",
      summary: "Ngăn hai người biên tập cùng lúc ghi đè mất dữ liệu bằng ConcurrencyToken (Guid) trả về HTTP 409 Conflict.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_articles", action: "Kiểm tra quyền sở hữu bài viết qua ArticleOwnerOrHostHandler.", payload: "PUT /api/v1/articles/{id}" },
        { order: 2, edgeId: "e_art_ctrl_svc", action: "ArticlesController chuyển ArticleUpdateDto (kèm ConcurrencyToken) vào ArticleService.", payload: "{ title, markdownContent, concurrencyToken }" },
        { order: 3, edgeId: "e_art_svc_dom", action: "So sánh dto.ConcurrencyToken != article.ConcurrencyToken → ném ConcurrencyConflictException (409) hoặc xoay vòng Guid mới.", payload: "409 Conflict nếu bản cũ | Tái tạo ArticleBlocks nếu hợp lệ" },
        { order: 4, edgeId: "e_art_svc_repo", action: "Cập nhật Article, ContentSha256 và danh sách ArticleBlocks mới.", payload: "IArticleRepository.Update()" },
        { order: 5, edgeId: "e_repo_art_db", action: "EF Core đối chiếu cột IsConcurrencyToken khi SaveChangesAsync.", payload: "200 OK + ConcurrencyToken mới" }
      ]
    },
    {
      id: "seq_youtube_channel",
      code: "SEQ-04",
      category: "sequence",
      aspect: "ingestion",
      actor: "System",
      name: "Producer–Consumer nạp YouTube qua Channel<T> & SSRF Guard",
      summary: "Tách hoàn toàn tác vụ gọi mạng ngoài YouTube khỏi luồng HTTP để đảm bảo API luôn phản hồi < 20ms.",
      steps: [
        { order: 1, edgeId: "e_ing_ctrl_queue", action: "Producer (Controller) ghi YouTubeIngestionJob vào Bounded Channel<T> và trả 202 ngay.", payload: "MemoryCache[taskId] = Queued" },
        { order: 2, edgeId: "e_ing_worker_queue", action: "Consumer (Worker) đọc Channel bất đồng bộ, gọi HttpYouTubeTranscriptProvider có SSRF Whitelist.", payload: "Whitelist: *.youtube.com, *.googlevideo.com" },
        { order: 3, edgeId: "e_ing_worker_fmt", action: "Parse JSON3/XML fallback, làm sạch HTML và ghép thành Markdown theo từng phút.", payload: "YouTubeTranscriptFormatter" },
        { order: 4, edgeId: "e_ing_worker_art", action: "Tạo DI Scope mới, gọi IArticleService.CreateAsync() và lưu trạng thái Completed.", payload: "MemoryCache[taskId] = Completed + ArticleSlug" }
      ]
    },
    {
      id: "seq_zip_packaging",
      code: "SEQ-05",
      category: "sequence",
      aspect: "content",
      actor: "System",
      name: "Đóng gói ZIP dự phòng & Viết lại đường dẫn Assets",
      summary: "Biến bài viết Web thành kho lưu trữ độc lập mở được ngay trong Obsidian / PKM cục bộ không cần Internet.",
      steps: [
        { order: 1, edgeId: "e_art_ctrl_zip", action: "Nhận yêu cầu xuất tệp nén từ trình duyệt.", payload: "GET /api/v1/articles/{id}/export-zip" },
        { order: 2, edgeId: "e_zip_svc_art", action: "Gọi ArticleService tạo ArticleBundleDto chứa Markdown gốc & danh sách ảnh.", payload: "Regex trích xuất /api/v1/files/{storedName}" },
        { order: 3, edgeId: "e_zip_svc_files", action: "Đọc từng tệp nhị phân an toàn (chống Path Traversal) đưa vào thư mục assets/ trong ZipArchive.", payload: "Rewrite link → ./assets/{fileName}" },
        { order: 4, edgeId: "e_art_svc_repo", action: "Đính kèm YAML Frontmatter (title, slug, tags, sha256) và article-bundle.json rồi stream về Client.", payload: "Content-Type: application/zip" }
      ]
    },
    {
      id: "seq_collab_crdt",
      code: "SEQ-06",
      category: "sequence",
      aspect: "realtime",
      actor: "System",
      name: "Cộng tác thời gian thực: Con trỏ LERP & Yjs CRDT Binary Relay",
      summary: "Truyền tải tọa độ con trỏ mượt 60fps và gói cập nhật nhị phân Yjs qua SignalR MessagePack không ghi đĩa.",
      steps: [
        { order: 1, edgeId: "e_cc_rate_hub", action: "Client kết nối /hubs/collaboration xác thực JWT qua query string ?access_token=...", payload: "Protocol: MessagePackHubProtocol" },
        { order: 2, edgeId: "e_hub_svc", action: "Kiểm tra Spotlight & quyền CanInteract (chặn con trỏ Audience khi Spotlight bật).", payload: "Audience Cursor Suppression" },
        { order: 3, edgeId: "e_hub_cache", action: "Đệm vị trí con trỏ (Sliding TTL 30s) & Yjs delta byte[] trên IMemoryCache rồi broadcast tới doc:{articleId}.", payload: "ReceiveCursorPosition | ReceiveCrdtUpdate" }
      ]
    },
    {
      id: "seq_heartbeat_eviction",
      code: "SEQ-07",
      category: "sequence",
      aspect: "realtime",
      actor: "System",
      name: "Worker giám sát Heartbeat (Eviction 30s & Auto-Revoke 60s)",
      summary: "Vòng lặp nền quét mỗi 5 giây để giữ trạng thái phòng học luôn sạch, tránh con trỏ ma và quyền bị treo.",
      steps: [
        { order: 1, edgeId: "e_worker_cr_hub", action: "ClassroomHeartbeatMonitorService quét danh sách kết nối mỗi 5s; ngắt kết nối im lặng > 30s.", payload: "Broadcast: ParticipantEvicted" },
        { order: 2, edgeId: "e_hub_cache", action: "Thu hồi quyền tương tác khi PermissionExpiresAtUtc đã quá 60s và dọn RAM presence.", payload: "Broadcast: InteractivePermissionUpdated(false)" },
        { order: 3, edgeId: "e_worker_cr_svc", action: "Đồng bộ trạng thái phòng với ClassroomSessionService khi cần cập nhật DB.", payload: "ClassroomPresenceTracker" }
      ]
    },
    {
      id: "seq_sweeper_and_seeder",
      code: "SEQ-08",
      category: "sequence",
      aspect: "ops",
      actor: "System",
      name: "Dọn phòng hết hạn (Sweeper) & Nạp 500 bài viết (CatalogSeeder)",
      summary: "Các tác vụ hệ thống tự động đóng phòng bỏ trống >15p và khởi tạo dữ liệu mẫu idempotent 500 bài.",
      steps: [
        { order: 1, edgeId: "e_worker_cr_svc", action: "ClassroomSessionSweeperService định kỳ tìm các phòng quá ExpiresAtUtc hoặc trống > 15 phút.", payload: "SweepExpiredAndIdleSessionsAsync()" },
        { order: 2, edgeId: "e_sess_svc_repo", action: "Chuyển trạng thái sang Completed, tắt Spotlight và ghi nhận EndedAt.", payload: "SessionStatus.Completed" },
        { order: 3, edgeId: "e_repo_sess_db", action: "Lưu trạng thái đóng phòng xuống EF Core.", payload: "SaveChangesAsync()" },
        { order: 4, edgeId: "e_diag_seed_tax", action: "Khi chạy --seed-catalog-500: KnowledgeCatalogSeeder nạp idempotent 7 Topic, 38 Aspect, 76 Category & 500 bài viết.", payload: "Batch 100 articles/commit" },
        { order: 5, edgeId: "e_diag_db", action: "Đảm bảo Migrations đã áp dụng đầy đủ trên SQLite / SQL Server 2022.", payload: "Database.MigrateAsync()" }
      ]
    }
  ]
};
