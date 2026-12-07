import type { ArchitectureDataset } from "./schema";

export const ARCHITECTURE_DATASET: ArchitectureDataset = {
  version: "2.1.0",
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
      summary: "REST API tạo phòng học nhiều bài viết, xét duyệt thành viên vào phòng, thêm/chuyển bài viết trong lớp và điều khiển Spotlight.",
      responsibilities: [
        "Tạo phòng gắn nhiều ArticleIds/ArticleUrls (Playlist), bỏ mật khẩu phòng",
        "Xét duyệt vào phòng (/participants/admission), thêm URL bài viết mới (/articles), chuyển bài đang chiếu (/articles/active)"
      ],
      highlights: ["Host Admission", "Multi-Article Playlist"]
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
        "ClassroomHub: Phòng chờ duyệt (RequestJoinApproval/RespondJoinApproval), đổi bài giảng đồng bộ (ActiveArticleChanged/PlaylistUpdated), Spotlight, Giơ tay & cấp quyền 60s",
        "CollaborationHub: Con trỏ tương đối [0..1] theo BlockId, chat nổi 8s, Yjs CRDT Binary Relay",
        "Chặn con trỏ Audience khi bật Spotlight mà chưa có CanInteract (Cursor Suppression)"
      ],
      highlights: ["MessagePack Binary", "Waiting Room Sync", "Yjs CRDT Relay"]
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
      subtitle: "Admission & Playlist Logic",
      layer: "application",
      aspect: "realtime",
      kind: "service",
      slotIndex: 0,
      sourcePath: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
      summary: "Quản trị vòng đời phòng học, cơ chế chủ phòng duyệt vào (Pending → Approved/Rejected), danh sách nhiều bài viết và thời hạn phòng.",
      responsibilities: [
        "Phân giải nhiều ArticleIds/ArticleUrls lưu vào ArticleIdsJson; cho phép thêm bài mới bằng URL ngay khi lớp đang học",
        "Tạo yêu cầu Pending cho học viên mới, chỉ cho vào lớp sau khi chủ phòng duyệt (RespondAdmissionAsync)"
      ],
      highlights: ["Pending → Approved", "Live URL Add/Switch"]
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
      summary: "Thực thể phiên phòng học nhiều bài viết và thành viên kèm trạng thái xét duyệt vào phòng & quyền tương tác.",
      responsibilities: [
        "Lưu RoomCode, ArticleId (bài đang chiếu), ArticleIdsJson (playlist), IsSpotlightActive, ActiveBlockId, ExpiresAtUtc",
        "SessionParticipant theo dõi Role, AdmissionStatus (Pending/Approved/Rejected), CanInteract và PermissionExpiresAtUtc"
      ],
      highlights: ["AdmissionStatus", "ArticleIdsJson"]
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
    { id: "e_cc_pipe_rate", source: "cc_pipeline", target: "cc_ratelimit", relation: "intercepts", direction: "runtime", label: "Middleware → Guard", crossCutting: true },
    { id: "e_cc_rate_auth", source: "cc_ratelimit", target: "ctrl_auth", relation: "guards", direction: "runtime", label: "Auth RateLimit / JWT", crossCutting: true },
    { id: "e_cc_rate_articles", source: "cc_ratelimit", target: "ctrl_articles", relation: "guards", direction: "runtime", label: "JWT + OwnerOrHost", crossCutting: true },
    { id: "e_cc_rate_files", source: "cc_ratelimit", target: "ctrl_files", relation: "guards", direction: "runtime", label: "Upload RateLimit / JWT", crossCutting: true },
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
    { id: "e_auth_svc_dom", source: "svc_auth", target: "dom_user", relation: "invokes", direction: "runtime", label: "Tạo / Xác thực User" },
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
    { id: "e_ing_ctrl_queue", source: "ctrl_ingestion", target: "infra_youtube", relation: "enqueues", direction: "runtime", label: "Channel / Polling" },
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
    { id: "e_ops_svc_dom", source: "svc_ops", target: "dom_student", relation: "invokes", direction: "runtime", label: "Student Entity" },
    { id: "e_ops_svc_diag", source: "svc_ops", target: "infra_diag", relation: "delegates", direction: "runtime", label: "Migrations / StudentRepo" },
    { id: "e_diag_seed_tax", source: "infra_diag", target: "repo_taxonomy", relation: "invokes", direction: "runtime", label: "SeedCatalog500Async" },
    { id: "e_diag_db", source: "infra_diag", target: "cc_dbcontext", relation: "persists", direction: "runtime", label: "Migrate / Query DB", crossCutting: true },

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
    // ==================== TAB 1: 14 USE CASES (BY ACTOR) ====================
    {
      id: "uc_register",
      code: "UC-01",
      category: "use_case",
      aspect: "identity",
      actor: "Guest",
      name: "Đăng ký tài khoản mới (Register)",
      summary: "Người mới tạo tài khoản; hệ thống kiểm tra trùng Username/Email, băm mật khẩu BCrypt và cấp cặp Token trong cùng một Transaction.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_pipe_rate",
          action: "Request đi qua HTTP Middleware Pipeline (gắn X-Request-Id, OWASP Headers, đo thời gian).",
          beginnerNote: "Mọi yêu cầu từ trình duyệt đều phải đi qua 'cổng an ninh' chung này trước: nó gắn mã theo dõi để sau này dễ tìm lỗi và thêm các header bảo mật chống tấn công web.",
          payload: "POST /api/v1/auth/register"
        },
        {
          order: 2,
          edgeId: "e_cc_rate_auth",
          action: "Auth RateLimiter kiểm tra giới hạn số lần gửi yêu cầu theo IP (15 lần/phút ở Production).",
          beginnerNote: "Chặn kẻ xấu viết tool spam tạo hàng nghìn tài khoản giả cùng lúc làm đầy cơ sở dữ liệu hoặc treo máy chủ.",
          payload: "Partition: auth:{clientIp} (vượt ngưỡng → 429 Too Many Requests)"
        },
        {
          order: 3,
          edgeId: "e_auth_ctrl_svc",
          action: "AuthController gọi IAuthService.RegisterAsync() sau khi ASP.NET Core kiểm tra định dạng đầu vào.",
          beginnerNote: "Controller giống như 'lễ tân': chỉ kiểm tra phiếu đăng ký có thiếu email hay mật khẩu quá ngắn không, rồi bàn giao cho AuthService ('bộ phận chuyên môn') xử lý kiểm tra trùng tài khoản và cấp vé đăng nhập.",
          payload: "UserRegisterDto { username, email, password }"
        },
        {
          order: 4,
          edgeId: "e_auth_svc_sec",
          action: "Băm mật khẩu bằng BCrypt (workFactor 11) và tạo cặp JWT Access Token + Refresh Token.",
          beginnerNote: "Hệ thống KHÔNG BAO GIỜ lưu mật khẩu thô (như '123456') vào DB; BCrypt biến mật khẩu thành chuỗi mã hóa một chiều để kể cả bị lộ DB cũng không đọc được mật khẩu gốc.",
          payload: "BCryptPasswordHasher + JwtTokenService"
        },
        {
          order: 5,
          edgeId: "e_auth_svc_dom",
          action: "Khởi tạo thực thể User (vai trò mặc định Audience) và bản ghi RefreshToken hiệu lực 7 ngày.",
          beginnerNote: "Tài khoản tự đăng ký luôn chỉ được gán quyền cơ bản nhất (Audience) để đảm bảo không ai tự đăng ký làm quản trị viên (Host) được.",
          payload: "UserRole.Audience, IsActive = true"
        },
        {
          order: 6,
          edgeId: "e_auth_svc_repo",
          action: "Đưa User và RefreshToken vào Repository để chuẩn bị ghi xuống cơ sở dữ liệu.",
          beginnerNote: "Service không viết câu lệnh SQL trực tiếp mà giao qua Repository để sau này đổi từ SQLite sang SQL Server không cần sửa logic đăng ký.",
          payload: "IUserRepository.AddAsync + IRefreshTokenRepository.AddAsync"
        },
        {
          order: 7,
          edgeId: "e_repo_users_db",
          action: "Commit Transaction xuống EF Core: lưu cả User và RefreshToken thành công cùng lúc.",
          beginnerNote: "Dùng Transaction đảm bảo 'được ăn cả, ngã về không': nếu lưu RefreshToken bị lỗi giữa chừng thì User cũng bị hủy bỏ, tránh sinh ra tài khoản bị kẹt nửa chừng.",
          payload: "201 Created { accessToken, refreshToken, user }"
        }
      ]
    },
    {
      id: "uc_login",
      code: "UC-02",
      category: "use_case",
      aspect: "identity",
      actor: "Guest",
      name: "Đăng nhập hệ thống (Login)",
      summary: "Xác thực bằng Username hoặc Email, chống dò tài khoản (User Enumeration) và cấp cặp JWT + Refresh Token.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_auth",
          action: "Auth RateLimiter giới hạn tần suất thử đăng nhập sai theo từng IP.",
          beginnerNote: "Ngăn hacker dùng máy tính thử hàng nghìn mật khẩu mỗi giây (Brute-Force) để đoán mật khẩu tài khoản của bạn.",
          payload: "POST /api/v1/auth/login"
        },
        {
          order: 2,
          edgeId: "e_auth_ctrl_svc",
          action: "AuthController nhận username/password và chuyển xuống IAuthService.LoginAsync().",
          beginnerNote: "Controller không tự mở DB kiểm tra mật khẩu; nó gọi Service để mọi quy tắc bảo mật (kiểm tra khóa tài khoản, chống dò user) chỉ viết ở một nơi duy nhất.",
          payload: "LoginRequestDto { username, password }"
        },
        {
          order: 3,
          edgeId: "e_auth_svc_repo",
          action: "Tìm User theo Username hoặc Email trong cơ sở dữ liệu.",
          beginnerNote: "Cho phép người dùng nhập tên tài khoản HOẶC email đều đăng nhập được tiện lợi hơn.",
          payload: "IUserRepository.GetByUsernameOrEmailAsync()"
        },
        {
          order: 4,
          edgeId: "e_auth_svc_sec",
          action: "Đối chiếu mật khẩu với chuỗi băm BCrypt; nếu sai trả về lỗi chung 401 (không nói rõ sai user hay pass).",
          beginnerNote: "Đây gọi là chống 'User Enumeration': nếu hệ thống báo 'Email không tồn tại', kẻ xấu sẽ biết được email nào đã đăng ký để nhắm mục tiêu tấn công.",
          payload: "VerifyPassword() → Ký JWT mới + RefreshToken"
        },
        {
          order: 5,
          edgeId: "e_repo_users_db",
          action: "Lưu mã băm Refresh Token mới vào bảng RefreshTokens và trả về cho Frontend.",
          beginnerNote: "Frontend (Next.js) sẽ cất Refresh Token vào Cookie bảo mật (HttpOnly) để giữ bạn đăng nhập liên tục 7 ngày mà JavaScript độc hại không đọc trộm được.",
          payload: "200 OK { accessToken (60m), refreshToken (7d) }"
        }
      ]
    },
    {
      id: "uc_me_logout",
      code: "UC-03",
      category: "use_case",
      aspect: "identity",
      actor: "Audience",
      name: "Xem hồ sơ cá nhân (/me) & Đăng xuất (/logout)",
      summary: "Đọc thông tin tài khoản hiện tại từ JWT Claims và thu hồi hiệu lực Refresh Token khi đăng xuất.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_auth",
          action: "Middleware JWT xác thực chữ ký chữ số của Access Token đính kèm trong Header Authorization.",
          beginnerNote: "Mỗi lần bạn mở trang Tài khoản hoặc bấm Đăng xuất, hệ thống kiểm tra 'thẻ thông hành' (JWT) xem có bị giả mạo hoặc hết hạn chưa.",
          payload: "GET /api/v1/auth/me | POST /api/v1/auth/logout"
        },
        {
          order: 2,
          edgeId: "e_auth_ctrl_svc",
          action: "AuthController trích xuất UserId từ JWT Claims (cho /me) hoặc gửi RefreshToken xuống AuthService.LogoutAsync().",
          beginnerNote: "Backend không tin UserId do người dùng tự gõ lên; nó chỉ đọc UserId nằm bên trong chiếc vé JWT đã được máy chủ ký đóng dấu.",
          payload: "ClaimTypes.NameIdentifier | LogoutRequestDto"
        },
        {
          order: 3,
          edgeId: "e_auth_svc_sec",
          action: "Băm SHA-256 chuỗi RefreshToken gửi lên để tìm đúng bản ghi tương ứng trong CSDL.",
          beginnerNote: "Giống mật khẩu, Refresh Token trong DB cũng được băm nên cần băm lại chuỗi người dùng gửi lên rồi mới đem đi so khớp.",
          payload: "HashRefreshToken(dto.RefreshToken)"
        },
        {
          order: 4,
          edgeId: "e_auth_svc_repo",
          action: "Đánh dấu IsRevoked = true cho Refresh Token hiện tại và lưu xuống CSDL.",
          beginnerNote: "Khi đã đánh dấu thu hồi, chiếc vé làm mới đó trở nên vô hiệu vĩnh viễn — kể cả ai lấy được cookie cũ cũng không thể gia hạn phiên đăng nhập nữa.",
          payload: "200 OK { revoked: true }"
        }
      ]
    },
    {
      id: "uc_browse_read_article",
      code: "UC-04",
      category: "use_case",
      aspect: "content",
      actor: "Guest",
      name: "Duyệt Cây Tri Thức 4 cấp & Đọc bài viết (View Dedupe)",
      summary: "Độc giả mở mục lục 4 tầng, xem bài viết Markdown giàu định dạng có chống đếm lượt xem ảo trong 15 phút.",
      steps: [
        {
          order: 1,
          edgeId: "e_tax_ctrl_svc",
          action: "TaxonomyOverviewController gọi TaxonomyOverviewService để dựng cây 3 tầng Topic → Aspect → Category.",
          beginnerNote: "Thay vì gọi 3 API rời rạc gây chậm trang web, hệ thống gom toàn bộ mục lục và số bài viết của từng mục trả về trong 1 lần gọi duy nhất.",
          payload: "GET /api/v1/taxonomy/overview"
        },
        {
          order: 2,
          edgeId: "e_tax_svc_repo",
          action: "Truy vấn cây phân loại bằng AsNoTracking() và AsSplitQuery().",
          beginnerNote: "Vì chỉ đọc dữ liệu ra xem chứ không sửa, AsNoTracking giúp EF Core bỏ qua bước theo dõi thay đổi, nhờ đó nhanh hơn và tốn ít RAM hơn hẳn.",
          payload: "7 Topics · 38 Aspects · 76 Categories"
        },
        {
          order: 3,
          edgeId: "e_art_ctrl_svc",
          action: "ArticlesController kiểm tra bộ nhớ đệm 15 phút (View Dedupe) rồi gọi ArticleService.GetBySlugAsync().",
          beginnerNote: "Nếu một người bấm F5 tải lại trang liên tục 20 lần trong 15 phút, bộ nhớ đệm sẽ nhớ mặt họ và chỉ cộng đúng +1 lượt xem thật.",
          payload: "GET /api/v1/articles/slug/{slug}?trackView=true"
        },
        {
          order: 4,
          edgeId: "e_art_svc_repo",
          action: "Tải chi tiết bài viết kèm đường dẫn 4 cấp (Breadcrumbs), tác giả và danh sách ArticleBlocks.",
          beginnerNote: "Danh sách ArticleBlocks giúp trình duyệt biết từng đoạn văn/code có mã số nào để phục vụ tính năng mục lục và Spotlight phòng học.",
          payload: "ArticleRepository.GetBySlugWithHierarchyAsync()"
        },
        {
          order: 5,
          edgeId: "e_repo_art_db",
          action: "EF Core tự động gắn bộ lọc Global Query Filter (!IsDeleted) và trả kết quả về trình duyệt.",
          beginnerNote: "Bạn không bao giờ sợ bài viết đã xóa mềm vô tình hiện lại trên web vì EF Core tự động lọc bỏ chúng ở mọi câu truy vấn.",
          payload: "200 OK + ApiResponse<ArticleDetailResponseDto>"
        }
      ]
    },
    {
      id: "uc_search_paginate_articles",
      code: "UC-05",
      category: "use_case",
      aspect: "content",
      actor: "Guest",
      name: "Tìm kiếm, Lọc đa chiều & Phân trang bài viết",
      summary: "Lọc 500+ bài viết theo Topic, Aspect, Category, Tác giả, từ khóa, sắp xếp động và phân trang chuẩn PagedResult.",
      steps: [
        {
          order: 1,
          edgeId: "e_art_ctrl_svc",
          action: "ArticlesController nhận bộ tham số truy vấn (ArticleFilterQuery) và gọi GetPagedAsync().",
          beginnerNote: "Khi kho có 500 bài viết, không thể tải tất cả 500 bài cùng lúc vì sẽ rất nặng; ta chỉ lấy đúng 1 trang (ví dụ 10–20 bài) theo bộ lọc người dùng chọn.",
          payload: "GET /api/v1/articles?topicId=...&searchTerm=dotnet&pageNumber=1&pageSize=12"
        },
        {
          order: 2,
          edgeId: "e_art_svc_repo",
          action: "ArticleService chuyển điều kiện lọc xuống ArticleRepository; tự kẹp PageSize trong khoảng [1..50].",
          beginnerNote: "Giới hạn PageSize tối đa 50 bài/lần để phòng trường hợp ai đó cố tình truyền pageSize=999999 làm tràn bộ nhớ máy chủ.",
          payload: "IArticleRepository.GetPagedAsync()"
        },
        {
          order: 3,
          edgeId: "e_repo_art_db",
          action: "EF Core dịch sang câu SQL có WHERE, ORDER BY và OFFSET/FETCH (Skip/Take) kèm đếm tổng số dòng.",
          beginnerNote: "Việc lọc và cắt trang diễn ra ngay trong CSDL (SQL) thay vì kéo hết lên RAM rồi mới cắt — đây là bí quyết giữ API luôn nhanh kể cả khi có hàng chục nghìn bài.",
          payload: "200 OK + Header X-Pagination { totalCount, totalPages, hasNextPage }"
        }
      ]
    },
    {
      id: "uc_author_article",
      code: "UC-06",
      category: "use_case",
      aspect: "content",
      actor: "Presenter",
      name: "Tạo mới & Xuất bản bài viết Markdown",
      summary: "Giảng viên viết bài mới; hệ thống tự động sinh Slug SEO, tính thời gian đọc, băm SHA-256 và bóc tách ArticleBlocks.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_articles",
          action: "Kiểm tra JWT Bearer và Policy RequireContentCreator (chỉ cho phép Host hoặc Presenter).",
          beginnerNote: "Khách vãng lai hoặc học viên (Audience) không thể gọi API này để đăng bài bừa bãi lên thư viện chính thức.",
          payload: "Authorization: Bearer <jwt>"
        },
        {
          order: 2,
          edgeId: "e_art_ctrl_svc",
          action: "ArticlesController tự gán AuthorId từ JWT (chống giả mạo tác giả) rồi gọi ArticleService.CreateAsync().",
          beginnerNote: "Dù ai đó cố tình sửa gói tin để ghi tên người khác làm tác giả, Controller vẫn ghi đè lại bằng đúng tài khoản đang đăng nhập.",
          payload: "POST /api/v1/articles (ArticleCreateDto)"
        },
        {
          order: 3,
          edgeId: "e_art_svc_dom",
          action: "Sinh Slug không dấu, ước lượng phút đọc (200 từ/phút), băm SHA-256, tạo ConcurrencyToken & tách ArticleBlocks.",
          beginnerNote: "Hệ thống tự làm hết các việc 'hậu cần' (tạo link đẹp, đếm phút đọc, tách từng khối đoạn văn) để tác giả chỉ việc tập trung viết nội dung Markdown.",
          payload: "MarkdownBlockExtractor.ExtractBlocks()"
        },
        {
          order: 4,
          edgeId: "e_art_svc_repo",
          action: "Kiểm tra Slug không trùng (trùng báo 409 Conflict) và đẩy bài viết vào IArticleRepository.",
          beginnerNote: "Mỗi bài viết phải có một đường dẫn (Slug) duy nhất giống như địa chỉ nhà, tránh hai bài có cùng URL gây nhầm lẫn.",
          payload: "IArticleRepository.AddAsync(article)"
        },
        {
          order: 5,
          edgeId: "e_repo_art_db",
          action: "EF Core lưu đồng thời bảng Articles và bảng con ArticleBlocks xuống CSDL.",
          beginnerNote: "Nhờ quan hệ cha-con trong EF Core, cả bài viết lẫn hàng chục khối đoạn văn bên trong đều được lưu gọn trong một lượt.",
          payload: "201 Created + Location Header"
        }
      ]
    },
    {
      id: "uc_like_delete_article",
      code: "UC-07",
      category: "use_case",
      aspect: "content",
      actor: "Audience",
      name: "Thả tim (Toggle Like) & Xóa bài viết (Mềm / Cứng)",
      summary: "Độc giả thả/bỏ tim bài viết (LikeCount); Quản trị viên Host thực hiện xóa mềm an toàn hoặc xóa cứng khi cần.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_articles",
          action: "Kiểm tra phân quyền: Like cho phép mọi độc giả; Xóa bài bắt buộc quyền Host.",
          beginnerNote: "Tương tác nhẹ như thả tim được mở thoáng để khuyến khích độc giả, nhưng thao tác nguy hiểm như xóa bài bị khóa chặt chỉ dành cho Host.",
          payload: "POST /api/v1/articles/{id}/like | DELETE /api/v1/articles/{id}"
        },
        {
          order: 2,
          edgeId: "e_art_ctrl_svc",
          action: "ArticlesController gọi ToggleLikeAsync() để cộng/trừ tim hoặc DeleteAsync() để xóa.",
          beginnerNote: "Mọi kiểm tra như 'số tim không bao giờ được âm (< 0)' đều được gói trong Service để dữ liệu luôn sạch.",
          payload: "{ isLiked: true } | hardDelete = false"
        },
        {
          order: 3,
          edgeId: "e_art_svc_repo",
          action: "Cập nhật LikeCount hoặc đánh dấu IsDeleted = true (xóa mềm) / xóa hẳn bản ghi (xóa cứng).",
          beginnerNote: "Xóa mềm giống như bỏ vào 'Thùng rác': bài viết ẩn khỏi web ngay lập tức nhưng vẫn còn trong CSDL phòng khi cần khôi phục hoặc đối soát.",
          payload: "IArticleRepository.Update() / Remove()"
        },
        {
          order: 4,
          edgeId: "e_repo_art_db",
          action: "Lưu thay đổi xuống CSDL và trả về tổng số lượt thích mới (hoặc 204 No Content khi xóa).",
          beginnerNote: "Frontend nhận lại con số LikeCount mới nhất từ máy chủ để hiển thị đồng bộ trên màn hình.",
          payload: "200 OK { likeCount } | 204 No Content"
        }
      ]
    },
    {
      id: "uc_pkm_sync_zip",
      code: "UC-08",
      category: "use_case",
      aspect: "content",
      actor: "Audience",
      name: "Đồng bộ PKM (ecosystem://bundle) & Xuất tệp ZIP",
      summary: "Người học xuất bài viết thành gói JSON tự chứa hoặc file .zip kèm ảnh đính kèm để lưu vào sổ tay ngoại tuyến.",
      steps: [
        {
          order: 1,
          edgeId: "e_art_ctrl_zip",
          action: "ArticlesController tiếp nhận yêu cầu xuất ZIP và ủy quyền cho ArticleZipExportService.",
          beginnerNote: "Vì việc nén file ZIP phức tạp và cần đọc nhiều file ảnh trên đĩa, ta tách hẳn ra một Service riêng thay vì nhồi vào ArticleService.",
          payload: "GET /api/v1/articles/{id}/export-zip"
        },
        {
          order: 2,
          edgeId: "e_zip_svc_art",
          action: "Gọi ArticleService.GetBundleByIdAsync() để lấy toàn bộ Markdown, mã SHA-256, cây chuyên mục và danh sách link ảnh.",
          beginnerNote: "Tái sử dụng ngay logic tạo gói JSON bundle của ArticleService để không phải viết lại code lấy dữ liệu bài viết lần thứ hai.",
          payload: "ArticleBundleDto"
        },
        {
          order: 3,
          edgeId: "e_art_svc_repo",
          action: "Đọc đầy đủ bài viết kèm Topic → Aspect → Category từ Repository.",
          beginnerNote: "Cần lấy đủ tên 3 cấp thư mục để lưu thành đường dẫn (CategoryPath) trong file ghi chú cá nhân của bạn.",
          payload: "ArticleRepository.GetByIdWithHierarchyAsync()"
        },
        {
          order: 4,
          edgeId: "e_zip_svc_files",
          action: "Đọc từng tệp ảnh cục bộ từ đĩa, nén vào thư mục assets/ và tự đổi link ảnh thành ./assets/...",
          beginnerNote: "Nhờ đổi sang đường dẫn tương đối ./assets/, khi bạn giải nén file ZIP vào máy tính không có mạng Internet thì hình ảnh trong bài vẫn hiện rõ 100%.",
          payload: "application/zip (YAML Frontmatter + bundle.json + assets/)"
        }
      ]
    },
    {
      id: "uc_secure_upload",
      code: "UC-09",
      category: "use_case",
      aspect: "files",
      actor: "Presenter",
      name: "Tải lên tệp an toàn (Single & Multi-Upload Partial Success)",
      summary: "Tải lên 1 hoặc tối đa 5 tệp qua hàng rào bảo mật 4 lớp; tệp hợp lệ vẫn được lưu, tệp lỗi báo rõ lý do.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_files",
          action: "Kiểm tra đăng nhập [Authorize] và Upload RateLimiter (tối đa 20 lượt/phút ở Production).",
          beginnerNote: "Ngăn người lạ chưa đăng nhập hoặc kẻ xấu spam upload liên tục làm đầy cứng ổ đĩa máy chủ.",
          payload: "POST /api/v1/files/upload | /upload-multiple"
        },
        {
          order: 2,
          edgeId: "e_files_ctrl_port",
          action: "FilesController chuyển IFormFile của ASP.NET Core sang FileUploadInput (thuần Stream) rồi gọi IFileStorageService.",
          beginnerNote: "Đây là mẹo giữ Clean Architecture sạch: tầng Application chỉ làm việc với Stream chuẩn của C#, không bị dính chặt vào thư viện web ASP.NET Core.",
          payload: "FileUploadInput { Content: Stream, FileName, Length }"
        },
        {
          order: 3,
          edgeId: "e_files_port_infra",
          action: "LocalFileStorageService kiểm tra 4 lớp (Dung lượng, Đuôi file, MIME, Magic Bytes), đổi tên Guid và lưu đĩa.",
          beginnerNote: "Nếu bạn upload 3 ảnh (2 ảnh chuẩn, 1 file .exe đổi đuôi thành .png), hệ thống vẫn lưu 2 ảnh chuẩn và từ chối đúng file giả mạo nhờ soi chữ ký nhị phân (Magic Bytes).",
          payload: "201 Created / 200 OK { uploadedFiles, errors }"
        }
      ]
    },
    {
      id: "uc_download_delete_file",
      code: "UC-10",
      category: "use_case",
      aspect: "files",
      actor: "Audience",
      name: "Tải xuống & Xóa tệp đính kèm chống Path Traversal",
      summary: "Phân phát tệp an toàn qua đường dẫn đã chuẩn hóa và chặn tuyệt đối kỹ thuật tấn công vượt thư mục (../).",
      steps: [
        {
          order: 1,
          edgeId: "e_files_ctrl_port",
          action: "FilesController nhận tên tệp lưu trữ (fileName) và gọi IFileStorageService.OpenReadAsync() / DeleteAsync().",
          beginnerNote: "Thay vì trỏ thẳng đường dẫn ổ đĩa, mọi yêu cầu tải hoặc xóa tệp đều đi qua lớp kiểm soát an ninh trung tâm.",
          payload: "GET /api/v1/files/{fileName} | DELETE /api/v1/files/{fileName}"
        },
        {
          order: 2,
          edgeId: "e_files_port_infra",
          action: "ResolveSafeTargetFilePath chặn mọi ký tự ../, /, \\ và xác nhận tệp nằm gọn trong thư mục wwwroot/uploads.",
          beginnerNote: "Chặn lỗ hổng 'Path Traversal': nếu kẻ tấn công cố tình yêu cầu tải '../../appsettings.json' để xem mật khẩu cấu hình, hệ thống sẽ lập tức từ chối.",
          payload: "200 OK FileStreamResult (MIME chuẩn) | 204 No Content"
        }
      ]
    },
    {
      id: "uc_youtube_ingest",
      code: "UC-11",
      category: "use_case",
      aspect: "ingestion",
      actor: "Presenter",
      name: "Nạp video YouTube thành bài viết Markdown (202 + Polling)",
      summary: "Giảng viên dán link YouTube, nhận phản hồi 202 ngay lập tức trong khi Worker chạy nền tải phụ đề và tạo bài Draft.",
      steps: [
        {
          order: 1,
          edgeId: "e_ing_ctrl_queue",
          action: "IngestionController tách VideoId, tạo TaskId (Queued) đẩy vào Channel<T> và trả 202 Accepted ngay lập tức.",
          beginnerNote: "Tải phụ đề từ YouTube có thể mất 5–10 giây; thay vì bắt trình duyệt chờ quay vòng vòng, API nhận giấy hẹn (TaskId) rồi trả lời ngay trong 10ms.",
          payload: "POST /api/v1/ingestion/youtube → 202 Accepted { taskId, statusUrl }"
        },
        {
          order: 2,
          edgeId: "e_ing_worker_queue",
          action: "YouTubeIngestionWorker đọc job từ hàng đợi và tải phụ đề qua HttpClient có danh sách trắng chống SSRF.",
          beginnerNote: "Worker giống như nhân viên bếp làm việc ở phía sau; danh sách trắng đảm bảo máy chủ chỉ gọi đúng trang YouTube thật chứ không bị lừa gọi vào mạng nội bộ.",
          payload: "IsAllowedCaptionUri(captionUrl) == true"
        },
        {
          order: 3,
          edgeId: "e_ing_worker_fmt",
          action: "YouTubeTranscriptFormatter làm sạch thẻ XML/HTML và gom đoạn có mốc thời gian [[mm:ss]].",
          beginnerNote: "Biến phụ đề rời rạc từng câu 2 giây thành bài ghi chú mạch lạc theo từng phút, bấm vào mốc thời gian là nhảy tới đúng giây đó trên video.",
          payload: "Markdown có mốc [01:00], [02:00]..."
        },
        {
          order: 4,
          edgeId: "e_ing_worker_art",
          action: "Worker gọi ArticleService.CreateAsync() tạo bài viết Nháp (Draft) và cập nhật trạng thái Completed để Frontend hỏi thăm (Polling).",
          beginnerNote: "Bài mới tạo luôn để ở trạng thái Nháp (Draft) để giảng viên đọc duyệt, chỉnh sửa lại cho đẹp rồi mới chính thức xuất bản.",
          payload: "GET /api/v1/ingestion/tasks/{taskId} → { status: 'Completed', articleSlug }"
        }
      ]
    },
    {
      id: "uc_classroom_host_lifecycle",
      code: "UC-12",
      category: "use_case",
      aspect: "realtime",
      actor: "Presenter",
      name: "Mở phòng nhiều bài viết, Duyệt thành viên & Điều phối Spotlight",
      summary: "Chủ phòng chọn sẵn nhiều bài viết khi tạo lớp, thêm/chuyển bài bằng URL ngay khi đang dạy, duyệt học viên vào phòng và điều phối Spotlight.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_sessions",
          action: "Kiểm tra JWT và nhận yêu cầu mở phòng kèm danh sách nhiều bài viết (ArticleIds / ArticleUrls) & thời hạn.",
          beginnerNote: "Bỏ hoàn toàn mật khẩu phòng phức tạp: bất kỳ thành viên đăng nhập nào cũng mở được phòng với danh sách nhiều bài học sẵn sàng để chuyển qua lại nhanh chóng.",
          payload: "POST /api/v1/sessions { title, articleIds[], articleUrls[], durationMinutes }"
        },
        {
          order: 2,
          edgeId: "e_sess_ctrl_svc",
          action: "SessionsController gọi ClassroomSessionService khởi tạo phòng học, tính ExpiresAtUtc và gán chủ phòng trạng thái Approved.",
          beginnerNote: "Mỗi phòng có thời lượng giới hạn (15–480 phút) để tránh phòng mở quên không tắt; chủ phòng tự động được duyệt vào thẳng không cần chờ.",
          payload: "ClassroomSessionCreateDto"
        },
        {
          order: 3,
          edgeId: "e_sess_svc_art",
          action: "Phân giải tất cả ArticleIds và tách Slug từ các ArticleUrls thành danh sách bài viết hợp lệ (ArticleIdsJson).",
          beginnerNote: "Khi đang dạy trong lớp, chủ phòng hoặc thành viên đã duyệt còn có thể dán thêm URL bài viết mới (/articles/slug) để xuất hiện tab sẵn sàng bấm hiển thị ngay.",
          payload: "POST /sessions/{code}/articles | PUT /sessions/{code}/articles/active"
        },
        {
          order: 4,
          edgeId: "e_sess_svc_repo",
          action: "Lưu ClassroomSession (ArticleIdsJson + ArticleId đang chiếu) và SessionParticipant chủ phòng xuống CSDL.",
          beginnerNote: "Lưu danh sách bài học xuống CSDL giúp khi tải lại trang hoặc học viên mới được duyệt vào, cả lớp vẫn nhìn thấy đúng danh sách bài giảng.",
          payload: "RoomCode (VD: NET801) + ArticleIdsJson[]"
        },
        {
          order: 5,
          edgeId: "e_hub_cache",
          action: "Qua ClassroomHub: duyệt thành viên (RespondJoinApproval), phát đồng bộ đổi bài viết (ActiveArticleChanged), bật Spotlight Mode và đóng phiên.",
          beginnerNote: "Khi chủ phòng bấm sang bài viết khác hoặc bật Spotlight, toàn bộ màn hình học viên tự động đồng bộ bài giảng và vị trí cuộn theo thời gian thực.",
          payload: "ActiveArticleChanged | SpotlightModeChanged | POST /sessions/{code}/end"
        }
      ]
    },
    {
      id: "uc_classroom_student_join",
      code: "UC-13",
      category: "use_case",
      aspect: "realtime",
      actor: "Audience",
      name: "Học viên xin duyệt vào phòng, Giơ tay & Nhận quyền 60s",
      summary: "Học viên bấm vào mã phòng → chờ ở Phòng chờ (Pending) → chủ phòng bấm Duyệt tức thì qua SignalR → vào lớp giơ tay nhận quyền tương tác 60s.",
      steps: [
        {
          order: 1,
          edgeId: "e_sess_ctrl_svc",
          action: "Học viên gọi POST /api/v1/sessions/{roomCode}/join mà không cần nhập mật khẩu phòng.",
          beginnerNote: "Thay vì phải hỏi và gõ mật khẩu dài dòng, học viên chỉ cần bấm vào phòng để gửi yêu cầu xin phép chủ phòng xác nhận.",
          payload: "POST /api/v1/sessions/{roomCode}/join"
        },
        {
          order: 2,
          edgeId: "e_sess_svc_dom",
          action: "ClassroomSessionService kiểm tra phòng còn Active, chưa quá hạn ExpiresAtUtc và ghi SessionParticipant với AdmissionStatus = Pending.",
          beginnerNote: "Học viên mới được giữ ở Phòng chờ (Pending) với CanInteract = false cho đến khi chủ phòng bấm 'Duyệt' (Approved) hoặc 'Từ chối' (Rejected).",
          payload: "SessionParticipant { AdmissionStatus: Pending, CanInteract: false }"
        },
        {
          order: 3,
          edgeId: "e_cc_rate_hub",
          action: "Phòng chờ mở kết nối SignalR (/hubs/classroom) gọi RequestJoinApproval để báo tức thì cho chủ phòng; khi chủ phòng bấm Duyệt, học viên tự động vào lớp.",
          beginnerNote: "Chủ phòng thấy ngay thẻ 'Chờ duyệt vào phòng' trên thanh bên và bấm 'Duyệt' — màn hình học viên tự chuyển thẳng vào lớp trong tích tắc mà không cần F5.",
          payload: "RequestJoinApproval → POST /participants/admission → JoinApprovalUpdated(approved: true)"
        },
        {
          order: 4,
          edgeId: "e_hub_svc",
          action: "Trong lớp, học viên chuyển xem các bài viết trong danh sách, dán thêm URL bài học hoặc bấm Giơ tay (HandRaise) xin quyền tương tác 60 giây.",
          beginnerNote: "Học viên có thể tự do bấm chuyển tab bài viết (khi không khóa Spotlight) và hạ tay hoàn tác nếu đổi ý; quyền tương tác tự động hết hạn sau 60s.",
          payload: "HandRaise(userId) → GrantInteractivePermission(roomCode, userId, 60s)"
        },
        {
          order: 5,
          edgeId: "e_hub_cache",
          action: "Hub cập nhật trạng thái CanInteract = true trên RAM và phát sự kiện tức thì cho cả phòng.",
          beginnerNote: "Mọi máy trong phòng nhận thông báo trong dưới 50 mili-giây để mở khóa con trỏ / vùng chỉnh sửa CRDT cho học viên vừa được gọi tên.",
          payload: "InteractivePermissionUpdated(canInteract: true, 60s)"
        }
      ]
    },
    {
      id: "uc_host_admin_cascade",
      code: "UC-14",
      category: "use_case",
      aspect: "taxonomy",
      actor: "Host",
      name: "Quản trị User, CRUD Taxonomy & Xóa mềm theo tầng",
      summary: "Quản trị viên Host đổi vai trò/khóa tài khoản (chặn tự khóa mình), tạo mục lục chuẩn SEO và xóa mềm đồng bộ cả nhánh.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_users",
          action: "Kiểm tra JWT bắt buộc vai trò Host ([Authorize(Policy = RequireHost)]).",
          beginnerNote: "Chỉ tài khoản quản trị cao nhất (Host) mới bước qua được cánh cửa này; Presenter và Audience đều bị trả về lỗi 403 Forbidden.",
          payload: "PATCH /api/v1/users/{id}/role"
        },
        {
          order: 2,
          edgeId: "e_users_ctrl_svc",
          action: "UsersController gọi UserService kèm ID người đang đăng nhập để kiểm tra chốt chặn an toàn.",
          beginnerNote: "Chốt chặn này ngăn quản trị viên bấm nhầm tự hạ quyền hoặc tự khóa tài khoản của chính mình khiến hệ thống mất người quản trị.",
          payload: "UserService.UpdateRoleAsync(targetId, newRole, currentHostId)"
        },
        {
          order: 3,
          edgeId: "e_users_svc_repo",
          action: "Lưu vai trò hoặc trạng thái khóa/mở khóa tài khoản xuống UserRepository.",
          beginnerNote: "Thay đổi có hiệu lực ngay với các lần đăng nhập/cấp token tiếp theo.",
          payload: "UserRole: Audience → Presenter"
        },
        {
          order: 4,
          edgeId: "e_cc_rate_taxonomy",
          action: "Host tạo mới hoặc xóa mềm một Topic gốc trên cây tri thức.",
          beginnerNote: "Mọi thay đổi cấu trúc cây mục lục lớn đều tập trung về Host để tránh phân loại bị loạn.",
          payload: "POST /api/v1/topics | DELETE /api/v1/topics/{id}"
        },
        {
          order: 5,
          edgeId: "e_tax_ctrl_svc",
          action: "TaxonomyService tự sinh Slug SEO tiếng Việt (khi tạo) hoặc mở Transaction xóa mềm cả Topic → Aspects → Categories.",
          beginnerNote: "Nếu xóa một Chủ đề lớn mà bỏ quên các Chuyên mục con ở lại thì dữ liệu sẽ bị 'mồ côi'; xóa theo tầng giúp dọn sạch đồng bộ cả nhánh.",
          payload: "SlugHelper + Cascading Soft Delete"
        },
        {
          order: 6,
          edgeId: "e_repo_tax_db",
          action: "Commit Transaction nguyên tử xuống EF Core (Rollback ngay nếu bất kỳ nhánh con nào gặp lỗi).",
          beginnerNote: "Đảm bảo cây dữ liệu luôn toàn vẹn 100%, không bao giờ xảy ra tình trạng cha đã xóa mà con vẫn còn.",
          payload: "201 Created | 204 No Content"
        }
      ]
    },

    // ==================== TAB 2: 10 TECHNICAL & SYSTEM SEQUENCE FLOWS ====================
    {
      id: "seq_www_pipeline",
      code: "SEQ-01",
      category: "sequence",
      aspect: "crosscutting",
      actor: "System",
      name: "Chuỗi HTTP Middleware & Gia cố bảo mật Internet (www)",
      summary: "Hành trình bảo vệ mọi HTTP request trước khi chạm tới Controller: Proxy IP → Exception → OWASP Headers → RateLimit.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_pipe_rate",
          action: "ForwardedHeaders giải mã IP thật → GlobalException bọc toàn bộ lỗi → SecurityHeaders gắn OWASP Headers → Logging & Timing (>500ms).",
          beginnerNote: "Hãy tưởng tượng đây là 4 trạm kiểm soát xếp nối tiếp nhau: bất kể bên trong có lỗi bất ngờ gì xảy ra, GlobalException sẽ bắt lại và trả JSON gọn gàng thay vì làm sập hoặc lộ mã nguồn máy chủ.",
          payload: "X-Request-Id, X-Content-Type-Options: nosniff, X-Frame-Options: DENY"
        },
        {
          order: 2,
          edgeId: "e_cc_rate_auth",
          action: "CORS kiểm tra nguồn trang web hợp lệ → RateLimiter kiểm tra ngưỡng IP (vượt trả 429 + Retry-After).",
          beginnerNote: "CORS ngăn trang web lạ giả mạo gọi lén API của bạn; RateLimiter giống van điều tiết lưu lượng chống tấn công dội bom request (DoS).",
          payload: "429 application/problem+json (RFC 7807)"
        },
        {
          order: 3,
          edgeId: "e_auth_ctrl_svc",
          action: "Chỉ các request hợp lệ, sạch sẽ và đúng hạn mức mới được phép đi vào Controller & Service nghiệp vụ.",
          beginnerNote: "Nhờ dọn sạch các vấn đề bảo mật/log ở lớp Middleware bên ngoài, code trong Controller và Service trở nên cực kỳ ngắn gọn và dễ đọc.",
          payload: "Clean Request → Application Layer"
        }
      ]
    },
    {
      id: "seq_token_reuse",
      code: "SEQ-02",
      category: "sequence",
      aspect: "identity",
      actor: "System",
      name: "Refresh Token Rotation & Chặn Token Reuse Attack",
      summary: "Phát hiện kẻ tấn công dùng lại Refresh Token đã bị thu hồi và lập tức khóa toàn bộ phiên đăng nhập của nạn nhân.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_auth",
          action: "Client gửi Refresh Token cũ qua POST /api/v1/auth/refresh khi Access Token 60 phút đã hết hạn.",
          beginnerNote: "Access Token chỉ sống ngắn (60 phút) để giảm rủi ro nếu bị lộ; khi hết hạn, trình duyệt âm thầm dùng Refresh Token để đổi lấy cặp vé mới.",
          payload: "{ refreshToken }"
        },
        {
          order: 2,
          edgeId: "e_auth_ctrl_svc",
          action: "AuthController chuyển Refresh Token xuống AuthService.RefreshTokenAsync().",
          beginnerNote: "Mỗi Refresh Token chỉ được phép dùng ĐÚNG 1 LẦN rồi hủy bỏ (gọi là Token Rotation).",
          payload: "IAuthService.RefreshTokenAsync()"
        },
        {
          order: 3,
          edgeId: "e_auth_svc_sec",
          action: "Băm SHA-256 chuỗi token nhận được để tra cứu trong bảng RefreshTokens.",
          beginnerNote: "Không bao giờ lưu chuỗi Refresh Token thô trong DB để tránh bị đánh cắp hàng loạt nếu lộ file sao lưu DB.",
          payload: "HashRefreshToken(rawToken)"
        },
        {
          order: 4,
          edgeId: "e_auth_svc_repo",
          action: "Nếu bản ghi token đã có IsRevoked == true → phát hiện Reuse Attack → gọi RevokeAllByUserIdAsync()!",
          beginnerNote: "Vì vé này đã từng đổi rồi mà nay lại có ai đó mang ra dùng lại, chắc chắn 1 trong 2 bên (bạn hoặc hacker) đã bị lộ vé → hệ thống 'kéo cầu dao' đăng xuất tất cả thiết bị để bảo vệ tài khoản ngay lập tức!",
          payload: "Reuse Attack Detected → Thu hồi toàn bộ phiên"
        },
        {
          order: 5,
          edgeId: "e_repo_users_db",
          action: "Lưu trạng thái thu hồi khẩn cấp (hoặc xoay vòng cấp cặp token mới nếu hợp lệ).",
          beginnerNote: "Người dùng thật chỉ cần đăng nhập lại bằng mật khẩu, còn hacker sẽ bị đá văng ngay lập tức.",
          payload: "401 Unauthorized (Reuse) | 200 OK (Rotated)"
        }
      ]
    },
    {
      id: "seq_optimistic_concurrency",
      code: "SEQ-03",
      category: "sequence",
      aspect: "content",
      actor: "System",
      name: "Cập nhật bài viết chống ghi đè (Optimistic Concurrency)",
      summary: "Ngăn hai người biên tập cùng lúc ghi đè mất dữ liệu của nhau bằng ConcurrencyToken (Guid) trả về 409 Conflict.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_articles",
          action: "Kiểm tra quyền sở hữu bài viết qua ArticleOwnerOrHostHandler (chỉ tác giả gốc hoặc Host mới được sửa).",
          beginnerNote: "Dù cùng là giảng viên (Presenter), người B cũng không được tự ý sửa bài viết của người A.",
          payload: "PUT /api/v1/articles/{id}"
        },
        {
          order: 2,
          edgeId: "e_art_ctrl_svc",
          action: "ArticlesController gửi nội dung mới kèm mã phiên bản cũ (ConcurrencyToken) vào ArticleService.UpdateAsync().",
          beginnerNote: "ConcurrencyToken giống như 'số phiên bản' của tài liệu lúc bạn mở lên để sửa.",
          payload: "{ title, markdownContent, concurrencyToken }"
        },
        {
          order: 3,
          edgeId: "e_art_svc_dom",
          action: "So sánh dto.ConcurrencyToken != article.ConcurrencyToken → nếu khác nhau lập tức ném lỗi 409 Conflict.",
          beginnerNote: "Nếu trong lúc bạn đang gõ, người khác đã kịp lưu bản mới hơn, hệ thống sẽ báo lỗi 409 để bạn tải bản mới về gộp lại thay vì âm thầm xóa mất công sức của người kia.",
          payload: "ConcurrencyConflictException (409) | Xoay vòng Guid mới"
        },
        {
          order: 4,
          edgeId: "e_art_svc_repo",
          action: "Nếu khớp phiên bản: tính lại SHA-256, tạo ConcurrencyToken mới và tái tạo danh sách ArticleBlocks.",
          beginnerNote: "Bất kỳ thay đổi nào về đoạn văn/tiêu đề đều được đồng bộ lại vào bảng ArticleBlocks để mục lục và Spotlight luôn chính xác.",
          payload: "IArticleRepository.Update()"
        },
        {
          order: 5,
          edgeId: "e_repo_art_db",
          action: "EF Core đối chiếu cột IsConcurrencyToken ngay trong câu lệnh SQL UPDATE và lưu xuống DB.",
          beginnerNote: "Kiểm tra kép ở cả tầng Service lẫn tầng SQL giúp chống đụng độ ngay cả khi 2 người bấm nút Lưu trong cùng một mili-giây.",
          payload: "200 OK + ConcurrencyToken mới"
        }
      ]
    },
    {
      id: "seq_youtube_channel",
      code: "SEQ-04",
      category: "sequence",
      aspect: "ingestion",
      actor: "System",
      name: "Producer–Consumer nạp YouTube qua Channel<T> & SSRF Guard",
      summary: "Tách hoàn toàn tác vụ gọi mạng ngoài YouTube khỏi luồng HTTP để đảm bảo API luôn phản hồi tức thì.",
      steps: [
        {
          order: 1,
          edgeId: "e_ing_ctrl_queue",
          action: "Producer (Controller) ghi YouTubeIngestionJob vào hàng đợi Channel<T> và lưu trạng thái Queued trên RAM.",
          beginnerNote: "Channel<T> giống như 'băng chuyền' nối giữa quầy nhận đơn (Controller) và nhân viên xử lý hậu cần (Worker) trong cùng một tiến trình .NET cực nhanh.",
          payload: "MemoryCache[taskId] = Queued → 202 Accepted"
        },
        {
          order: 2,
          edgeId: "e_ing_worker_queue",
          action: "Consumer (Worker) rút job từ Channel, kiểm tra tên miền HTTPS bằng SSRF Guard rồi tải phụ đề.",
          beginnerNote: "SSRF Guard chặn mọi link trỏ về 127.0.0.1 hay 169.254.169.254 để kẻ xấu không lợi dụng máy chủ của bạn quét mạng nội bộ.",
          payload: "Whitelist: *.youtube.com, *.googlevideo.com"
        },
        {
          order: 3,
          edgeId: "e_ing_worker_fmt",
          action: "Phân tích JSON3/XML fallback, lọc bỏ thẻ HTML rác và nhóm văn bản theo mốc 60 giây.",
          beginnerNote: "YouTube đôi khi trả định dạng JSON3, đôi khi trả XML — bộ Formatter hỗ trợ cả hai để ít bị lỗi nhất có thể.",
          payload: "YouTubeTranscriptFormatter.FormatMarkdown()"
        },
        {
          order: 4,
          edgeId: "e_ing_worker_art",
          action: "Worker tạo DI Scope mới, gọi ArticleService.CreateAsync() lưu bài Nháp và cập nhật Task Store thành Completed.",
          beginnerNote: "Vì Worker sống suốt đời ứng dụng (Singleton) còn DbContext chỉ sống theo từng lượt (Scoped), Worker bắt buộc phải mở một Scope riêng cho mỗi video.",
          payload: "MemoryCache[taskId] = Completed + ArticleSlug"
        }
      ]
    },
    {
      id: "seq_zip_packaging",
      code: "SEQ-05",
      category: "sequence",
      aspect: "content",
      actor: "System",
      name: "Đóng gói ZIP dự phòng & Viết lại đường dẫn Assets",
      summary: "Biến bài viết Web thành kho lưu trữ độc lập mở được ngay trong Obsidian / PKM cục bộ không cần mạng.",
      steps: [
        {
          order: 1,
          edgeId: "e_art_ctrl_zip",
          action: "Nhận yêu cầu xuất tệp nén ZIP từ trình duyệt.",
          beginnerNote: "Dành cho người dùng chỉ dùng trình duyệt Web mà chưa cài phần mềm Desktop PKM.",
          payload: "GET /api/v1/articles/{id}/export-zip"
        },
        {
          order: 2,
          edgeId: "e_zip_svc_art",
          action: "Lấy gói ArticleBundleDto và dùng Regex tìm tất cả ảnh /api/v1/files/{storedName} trong nội dung Markdown.",
          beginnerNote: "Quét bài viết để biết bài có nhúng những tấm ảnh minh họa nào cần đem đi theo.",
          payload: "Regex extract /api/v1/files/..."
        },
        {
          order: 3,
          edgeId: "e_zip_svc_files",
          action: "Đọc từng tệp nhị phân an toàn (qua chống Path Traversal), nén vào thư mục assets/ và đổi link sang ./assets/...",
          beginnerNote: "Đổi link từ địa chỉ web sang thư mục nội bộ để khi mang sang máy tính khác vẫn xem được ảnh ngoại tuyến.",
          payload: "ZipArchive + Rewrite → ./assets/{fileName}"
        },
        {
          order: 4,
          edgeId: "e_art_svc_repo",
          action: "Chèn YAML Frontmatter (title, slug, tags, sha256) lên đầu file .md, đính kèm article-bundle.json và trả về trình duyệt.",
          beginnerNote: "YAML Frontmatter là phần đầu chuẩn của các phần mềm ghi chú như Obsidian để tự nhận diện thẻ tag và tiêu đề.",
          payload: "Content-Type: application/zip"
        }
      ]
    },
    {
      id: "seq_file_4layer_guard",
      code: "SEQ-06",
      category: "sequence",
      aspect: "files",
      actor: "System",
      name: "Hàng rào 4 tầng kiểm tra tệp upload (Magic Bytes 512B)",
      summary: "Ngăn chặn mã độc giả mạo đuôi ảnh bằng cách đối chiếu chữ ký nhị phân gốc của tệp trước khi ghi xuống ổ đĩa.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_files",
          action: "Chặn ở biên bằng Upload RateLimiter và MultipartBodyLengthLimit (20MB).",
          beginnerNote: "Từ chối ngay các gói tin khổng lồ trước khi tốn CPU đọc nội dung bên trong.",
          payload: "MaxFilesPerRequest = 5, MaxRequestTotalBytes = 15MB"
        },
        {
          order: 2,
          edgeId: "e_files_ctrl_port",
          action: "Kiểm tra file không rỗng và đối chiếu giới hạn từ FileStorageOptions.",
          beginnerNote: "Các giới hạn (5MB, đuôi cho phép) được đọc từ file cấu hình (Options Pattern) nên có thể chỉnh nhanh mà không cần sửa code.",
          payload: "FileStorageOptions (ValidateOnStart)"
        },
        {
          order: 3,
          edgeId: "e_files_port_infra",
          action: "Kiểm tra tuần tự 4 lớp: (1) <= 5MB → (2) Whitelist đuôi tệp → (3) MIME Type → (4) Đọc 512 byte đầu (Magic Bytes) rồi đổi tên Guid.",
          beginnerNote: "Kẻ xấu có thể dễ dàng đổi tên 'virus.exe' thành 'anh.png', nhưng 4 byte đầu của file PNG thật luôn bắt buộc là '89 50 4E 47' — lớp Magic Bytes sẽ bắt bài ngay lập tức!",
          payload: "IncrementalHash (SHA-256) + Guid.NewGuid() + Extension"
        }
      ]
    },
    {
      id: "seq_collab_crdt",
      code: "SEQ-07",
      category: "sequence",
      aspect: "realtime",
      actor: "System",
      name: "Cộng tác thời gian thực: Con trỏ LERP & Yjs CRDT Binary Relay",
      summary: "Truyền tải tọa độ con trỏ mượt 60fps và gói cập nhật nhị phân Yjs qua SignalR MessagePack thuần RAM.",
      steps: [
        {
          order: 1,
          edgeId: "e_cc_rate_hub",
          action: "Client nối tới /hubs/collaboration bằng JWT qua ?access_token=... và nén nhị phân MessagePack.",
          beginnerNote: "Vì trình duyệt không cho gắn Header Authorization lên kết nối WebSocket chuẩn, SignalR đọc token từ tham số URL ?access_token=...",
          payload: "Protocol: MessagePackHubProtocol"
        },
        {
          order: 2,
          edgeId: "e_hub_svc",
          action: "Kiểm tra Spotlight & quyền CanInteract: tự chặn phát con trỏ học viên khi Spotlight đang bật (Audience Cursor Suppression).",
          beginnerNote: "Giúp giảm >95% lượng gói tin rác và giữ màn hình lớp học sạch sẽ khi giảng viên đang tập trung thuyết trình.",
          payload: "Audience Cursor Suppression"
        },
        {
          order: 3,
          edgeId: "e_hub_cache",
          action: "Đệm vị trí con trỏ [0..1] (Sliding TTL 30s) & delta Yjs CRDT byte[] trên IMemoryCache rồi phát tới nhóm doc:{articleId}.",
          beginnerNote: "Dữ liệu con trỏ thay đổi liên tục mỗi vài chục mili-giây nên chỉ lưu tạm trên RAM (hết 30s tự xóa), không bao giờ ghi xuống CSDL gây chậm hệ thống.",
          payload: "ReceiveCursorPosition | ReceiveCrdtUpdate"
        }
      ]
    },
    {
      id: "seq_heartbeat_eviction",
      code: "SEQ-08",
      category: "sequence",
      aspect: "realtime",
      actor: "System",
      name: "Worker giám sát Heartbeat (Eviction 30s & Auto-Revoke 60s)",
      summary: "Vòng lặp nền quét mỗi 5 giây để dọn kết nối rớt mạng đột ngột (tránh con trỏ ma) và tự thu hồi quyền 60s.",
      steps: [
        {
          order: 1,
          edgeId: "e_worker_cr_hub",
          action: "ClassroomHeartbeatMonitorService quét mỗi 5s: nếu kết nối im lặng > 30s (mất mạng/tắt máy ngang) sẽ tự động loại bỏ.",
          beginnerNote: "Khi ai đó bị cúp điện, trình duyệt không kịp gửi lời chào tạm biệt; nhịp tim (Heartbeat) giúp máy chủ phát hiện và dọn sạch 'bóng ma' sau 30 giây.",
          payload: "Broadcast: ParticipantEvicted"
        },
        {
          order: 2,
          edgeId: "e_hub_cache",
          action: "Thu hồi quyền tương tác khi hết hạn 60s và dọn bộ đệm hiện diện trên RAM.",
          beginnerNote: "Giảng viên không cần phải nhớ bấm tắt quyền thủ công cho từng học viên sau khi họ phát biểu xong.",
          payload: "Broadcast: InteractivePermissionUpdated(false)"
        },
        {
          order: 3,
          edgeId: "e_worker_cr_svc",
          action: "Đồng bộ lại trạng thái thành viên và bộ đếm phòng học với ClassroomPresenceTracker.",
          beginnerNote: "Giữ cho số lượng người đang học hiển thị trên giao diện luôn khớp thực tế.",
          payload: "ClassroomPresenceTracker"
        }
      ]
    },
    {
      id: "seq_sweeper_and_seeder",
      code: "SEQ-09",
      category: "sequence",
      aspect: "ops",
      actor: "System",
      name: "Dọn phòng hết hạn (Sweeper) & Nạp 500 bài (CatalogSeeder)",
      summary: "Tác vụ nền tự động đóng phòng bỏ trống >15 phút và CLI nạp idempotent 500 bài viết học thuật theo docs/topic.txt.",
      steps: [
        {
          order: 1,
          edgeId: "e_worker_cr_svc",
          action: "ClassroomSessionSweeperService định kỳ quét tìm các phòng quá ExpiresAtUtc hoặc trống người quá 15 phút.",
          beginnerNote: "Giống như bác bảo vệ đi kiểm tra cuối giờ: thấy lớp nào đã hết giờ hoặc không còn ai ngồi học quá 15 phút thì tự động tắt đèn đóng cửa.",
          payload: "SweepExpiredAndIdleSessionsAsync()"
        },
        {
          order: 2,
          edgeId: "e_sess_svc_repo",
          action: "Chuyển trạng thái phòng sang Completed, tắt Spotlight và ghi nhận thời điểm kết thúc EndedAt.",
          beginnerNote: "Phòng cũ vẫn được lưu lại lịch sử trong DB để thống kê chứ không bị xóa mất dấu vết.",
          payload: "SessionStatus.Completed"
        },
        {
          order: 3,
          edgeId: "e_repo_sess_db",
          action: "Lưu trạng thái đóng phòng xuống EF Core.",
          beginnerNote: "Hoàn tất vòng đời phòng học một cách tự động mà không cần quản trị viên can thiệp.",
          payload: "SaveChangesAsync()"
        },
        {
          order: 4,
          edgeId: "e_diag_seed_tax",
          action: "Khi chạy cờ --seed-catalog-500: KnowledgeCatalogSeeder nạp idempotent 7 Topic, 38 Aspect, 76 Category và 500 bài viết.",
          beginnerNote: "Idempotent nghĩa là bạn có chạy lệnh nạp 2 lần hay 10 lần thì hệ thống cũng chỉ giữ đúng 500 bài chứ không bao giờ tạo dữ liệu bị nhân đôi.",
          payload: "Batch 100 bài/lượt commit"
        },
        {
          order: 5,
          edgeId: "e_diag_db",
          action: "Đảm bảo toàn bộ EF Core Migrations đã cập nhật đầy đủ trên SQLite hoặc SQL Server 2022.",
          beginnerNote: "Tự động tạo bảng mới nếu máy lập trình viên vừa mới tải mã nguồn về lần đầu.",
          payload: "Database.MigrateAsync()"
        }
      ]
    },
    {
      id: "seq_diagnostics_lab_student",
      code: "SEQ-10",
      category: "sequence",
      aspect: "ops",
      actor: "System",
      name: "Chẩn đoán DB, Kiểm chứng DI Lifetimes & Lab CRUD Sinh viên",
      summary: "Nhóm luồng quan sát hệ thống (Migrations, đếm bảng, Transient/Scoped/Singleton) và bài thực hành CRUD N-Tier chuẩn.",
      steps: [
        {
          order: 1,
          edgeId: "e_ops_ctrl_svc",
          action: "DiagnosticsController / StudentsController gọi các dịch vụ kiểm chứng vòng đời DI hoặc StudentService.",
          beginnerNote: "Đây là 'phòng thí nghiệm' nhỏ gọn trong dự án: người mới có thể nhìn vào StudentsController → StudentService để học cách viết 1 tính năng CRUD 3 tầng đơn giản nhất trước khi đọc các phần phức tạp như SignalR.",
          payload: "GET /api/v1/diagnostics/lifetimes | /api/v1/students"
        },
        {
          order: 2,
          edgeId: "e_ops_svc_dom",
          action: "Thao tác với thực thể Student kế thừa BaseEntity (có sẵn Id, CreatedAt, IsDeleted).",
          beginnerNote: "Minh họa cách mọi thực thể trong hệ thống đều tái sử dụng khung BaseEntity chung để không phải viết lặp lại các cột ngày tạo/xóa mềm.",
          payload: "Student(FullName, Major, Gpa)"
        },
        {
          order: 3,
          edgeId: "e_ops_svc_diag",
          action: "Gọi DatabaseDiagnosticsService (đọc Migrations & thống kê số dòng mỗi bảng) hoặc StudentRepository.",
          beginnerNote: "Giúp lập trình viên kiểm tra nhanh xem CSDL đã kết nối thông suốt chưa và hiện đang có bao nhiêu bài viết/tài khoản.",
          payload: "DatabaseDiagnosticsService / StudentRepository"
        },
        {
          order: 4,
          edgeId: "e_diag_db",
          action: "Truy vấn trực tiếp qua ApplicationDbContext và trả về báo cáo JSON chuẩn ApiResponse<T>.",
          beginnerNote: "Mọi API dù là nghiệp vụ chính hay chẩn đoán đều dùng chung 1 vỏ JSON ApiResponse<T> để Frontend xử lý đồng nhất.",
          payload: "200 OK { canConnect: true, appliedMigrations, tableCounts }"
        }
      ]
    }
  ]
};
