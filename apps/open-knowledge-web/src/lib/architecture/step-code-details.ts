import type {
  ArchitectureEdge,
  ArchitectureNode,
  FlowStep
} from "./schema";

export interface StepCodeDetail {
  primaryFile: string;
  secondaryFile?: string;
  methodSignature: string;
  layerTransition: string;
  patternTag: string;
}

/**
 * Ánh xạ chính xác tệp C# và chữ ký phương thức thực tế trong src/ theo từng bước (flowId:order).
 */
const SPECIFIC_STEP_DETAILS: Record<string, Partial<StepCodeDetail>> = {
  // UC-01: Register
  "uc_register:1": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ApplicationBuilderExtensions.cs",
    secondaryFile: "src/Ecosystem.WebAPI/Middleware/SecurityHeadersMiddleware.cs",
    methodSignature: "UseForwardedHeaders() → GlobalExceptionMiddleware → SecurityHeadersMiddleware.InvokeAsync()",
    patternTag: "Middleware Pipeline"
  },
  "uc_register:2": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
    methodSignature: "AddSecurityHardeningServices() → RateLimiter Policy \"auth\" (FixedWindow)",
    patternTag: "Rate Limiting (429)"
  },
  "uc_register:3": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/AuthController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/AuthService.cs",
    methodSignature: "AuthController.Register(UserRegisterDto) → IAuthService.RegisterAsync(dto, ct)",
    patternTag: "Thin Controller → Service"
  },
  "uc_register:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Security/BCryptPasswordHasher.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Security/JwtTokenService.cs",
    methodSignature: "BCryptPasswordHasher.HashPassword(pw) & JwtTokenService.GenerateAccessToken(user)",
    patternTag: "BCrypt (wf=11) + JWT"
  },
  "uc_register:5": {
    primaryFile: "src/Ecosystem.Domain/Entities/User.cs",
    secondaryFile: "src/Ecosystem.Domain/Entities/RefreshToken.cs",
    methodSignature: "new User { Role = UserRole.Audience } & new RefreshToken { ExpiresAt = +7d }",
    patternTag: "Domain Entity Creation"
  },
  "uc_register:6": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/UserRepository.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Repositories/RefreshTokenRepository.cs",
    methodSignature: "IUnitOfWork.Users.AddAsync(user) & RefreshTokens.AddAsync(token)",
    patternTag: "Repository Pattern"
  },
  "uc_register:7": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/UnitOfWork.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "UnitOfWork.BeginTransactionAsync() → CommitTransactionAsync()",
    patternTag: "Atomic DB Transaction"
  },

  // UC-02: Login
  "uc_login:1": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
    methodSignature: "RateLimiter Policy \"auth\" (15 req/phút/IP Production)",
    patternTag: "Brute-Force Guard"
  },
  "uc_login:2": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/AuthController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/AuthService.cs",
    methodSignature: "AuthController.Login(LoginRequestDto) → IAuthService.LoginAsync(dto, ct)",
    patternTag: "Thin Controller → Service"
  },
  "uc_login:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/UserRepository.cs",
    methodSignature: "UserRepository.GetByUsernameOrEmailAsync(dto.Username, ct)",
    patternTag: "Unique Index Lookup"
  },
  "uc_login:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Security/BCryptPasswordHasher.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Security/JwtTokenService.cs",
    methodSignature: "VerifyPassword(plain, hash) → IssueTokensAsync(user)",
    patternTag: "Anti-User Enumeration"
  },
  "uc_login:5": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "UnitOfWork.SaveChangesAsync(ct) → lưu RefreshTokenHash",
    patternTag: "EF Core Persistence"
  },

  // UC-03: /me & /logout
  "uc_me_logout:1": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
    methodSignature: "JwtBearerHandler.HandleAuthenticateAsync() (ClockSkew = Zero)",
    patternTag: "JWT Signature Check"
  },
  "uc_me_logout:2": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/AuthController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/AuthService.cs",
    methodSignature: "AuthController.GetCurrentUser() | Logout(LogoutRequestDto) → LogoutAsync()",
    patternTag: "Claims Extraction"
  },
  "uc_me_logout:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Security/JwtTokenService.cs",
    methodSignature: "JwtTokenService.HashRefreshToken(dto.RefreshToken)",
    patternTag: "SHA-256 Token Hash"
  },
  "uc_me_logout:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/RefreshTokenRepository.cs",
    methodSignature: "storedToken.IsRevoked = true → SaveChangesAsync(ct)",
    patternTag: "Session Revocation"
  },

  // UC-04: Browse & Read Article
  "uc_browse_read_article:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/TaxonomyOverviewController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/TaxonomyOverviewService.cs",
    methodSignature: "TaxonomyOverviewController.GetOverview() → ITaxonomyOverviewService.GetOverviewAsync()",
    patternTag: "Aggregated Read Query"
  },
  "uc_browse_read_article:2": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/TopicRepository.cs",
    methodSignature: "Topics.AsNoTracking().Include(Aspects).ThenInclude(Categories).AsSplitQuery()",
    patternTag: "AsNoTracking + SplitQuery"
  },
  "uc_browse_read_article:3": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "ShouldIncrementView(15m TTL) → IArticleService.GetBySlugAsync(slug, incrementView)",
    patternTag: "View Dedupe (15m)"
  },
  "uc_browse_read_article:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
    methodSignature: "ArticleRepository.GetBySlugWithHierarchyAsync(slug, asNoTracking: true)",
    patternTag: "4-Tier Breadcrumb Load"
  },
  "uc_browse_read_article:5": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "HasQueryFilter(e => !e.IsDeleted) → ApiResponse<ArticleDetailResponseDto>",
    patternTag: "Global Soft-Delete Filter"
  },

  // UC-05: Search & Paginate
  "uc_search_paginate_articles:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "ArticlesController.GetAll(ArticleFilterQuery) → ArticleService.GetPagedAsync()",
    patternTag: "Filtered Pagination"
  },
  "uc_search_paginate_articles:2": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
    methodSignature: "ArticleRepository.GetPagedAsync(topicId, aspectId, categoryId, searchTerm, sortBy, page, size)",
    patternTag: "PageSize Guard [1..50]"
  },
  "uc_search_paginate_articles:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "Skip((page-1)*size).Take(size) + Response.Headers[\"X-Pagination\"]",
    patternTag: "SQL OFFSET / FETCH"
  },

  // UC-06: Author Article
  "uc_author_article:1": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
    methodSignature: "[Authorize(Policy = AuthConstants.Policies.RequireContentCreator)]",
    patternTag: "RBAC (Host / Presenter)"
  },
  "uc_author_article:2": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "ArticlesController.Create(ArticleCreateDto) → IArticleService.CreateAsync(dto, ct)",
    patternTag: "Anti-Author Spoofing"
  },
  "uc_author_article:3": {
    primaryFile: "src/Ecosystem.Application/Common/MarkdownBlockExtractor.cs",
    secondaryFile: "src/Ecosystem.Domain/Entities/Article.cs",
    methodSignature: "SlugHelper.GenerateSlug() + HashHelper.ComputeSha256Hex() + MarkdownBlockExtractor.ExtractBlocks()",
    patternTag: "AST Block Extraction"
  },
  "uc_author_article:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
    methodSignature: "SlugExistsAsync(slug) → IUnitOfWork.Articles.AddAsync(article)",
    patternTag: "Unique Slug Check (409)"
  },
  "uc_author_article:5": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "UnitOfWork.SaveChangesAsync(ct) → INSERT Articles & ArticleBlocks",
    patternTag: "Aggregate Persistence"
  },

  // UC-07: Like & Delete
  "uc_like_delete_article:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    methodSignature: "[AllowAnonymous] ToggleLike | [Authorize(Policy = RequireHost)] Delete",
    patternTag: "Asymmetric RBAC"
  },
  "uc_like_delete_article:2": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "ArticleService.ToggleLikeAsync(id, isLiked) | DeleteAsync(id, hardDelete)",
    patternTag: "Business Invariants"
  },
  "uc_like_delete_article:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
    methodSignature: "article.LikeCount += delta | article.IsDeleted = true (Soft Delete)",
    patternTag: "Soft vs Hard Delete"
  },
  "uc_like_delete_article:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "UnitOfWork.SaveChangesAsync(ct)",
    patternTag: "EF Core Commit"
  },

  // UC-08: PKM Bundle & ZIP
  "uc_pkm_sync_zip:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleZipExportService.cs",
    methodSignature: "ArticlesController.ExportZip(id) → IArticleZipExportService.ExportArticleZipAsync()",
    patternTag: "ZIP Export Fallback"
  },
  "uc_pkm_sync_zip:2": {
    primaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "ArticleService.GetBundleByIdAsync(id, baseUrl, ct)",
    patternTag: "ecosystem://bundle"
  },
  "uc_pkm_sync_zip:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
    methodSignature: "ArticleRepository.GetByIdWithHierarchyAsync(id, asNoTracking: true)",
    patternTag: "Hierarchy & Path Load"
  },
  "uc_pkm_sync_zip:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Files/LocalFileStorageService.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleZipExportService.cs",
    methodSignature: "LocalFileStorageService.OpenDownloadAsync(name) → ZipArchive(./assets/...)",
    patternTag: "Offline Asset Rewrite"
  },

  // UC-09: Secure Upload
  "uc_secure_upload:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/FilesController.cs",
    methodSignature: "[Authorize] + [EnableRateLimiting(\"upload\")]",
    patternTag: "Upload RateLimit (20/m)"
  },
  "uc_secure_upload:2": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/FilesController.cs",
    secondaryFile: "src/Ecosystem.Application/Interfaces/IFileStorageService.cs",
    methodSignature: "FilesController.Upload(IFormFile) / UploadMultiple(List<IFormFile>) → FileUploadInput",
    patternTag: "Stream Abstraction"
  },
  "uc_secure_upload:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Files/LocalFileStorageService.cs",
    methodSignature: "LocalFileStorageService.UploadAsync() / UploadMultipleAsync() (4-Layer Magic Bytes)",
    patternTag: "4-Layer Security"
  },

  // UC-10: Download / Delete File
  "uc_download_delete_file:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/FilesController.cs",
    methodSignature: "FilesController.Download(fileName) | Delete(fileName)",
    patternTag: "Controlled Asset API"
  },
  "uc_download_delete_file:2": {
    primaryFile: "src/Ecosystem.Infrastructure/Files/LocalFileStorageService.cs",
    methodSignature: "ResolveSafeTargetFilePath(fileName) → OpenDownloadAsync() | DeleteAsync()",
    patternTag: "Anti-Path Traversal"
  },

  // UC-11: YouTube Ingestion
  "uc_youtube_ingest:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/IngestionController.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Services/InMemoryIngestionQueueAndStore.cs",
    methodSignature: "IngestionController.EnqueueYouTube() → Channel.Writer.WriteAsync() (202 Accepted)",
    patternTag: "Async Enqueue (202)"
  },
  "uc_youtube_ingest:2": {
    primaryFile: "src/Ecosystem.WebAPI/Services/YouTubeIngestionWorker.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Services/HttpYouTubeTranscriptProvider.cs",
    methodSignature: "HttpYouTubeTranscriptProvider.IsAllowedCaptionUri() → FetchTranscriptAsync()",
    patternTag: "SSRF Whitelist"
  },
  "uc_youtube_ingest:3": {
    primaryFile: "src/Ecosystem.Application/Common/YouTubeTranscriptFormatter.cs",
    methodSignature: "YouTubeTranscriptFormatter.ParseJson3/Xml() → FormatMarkdownWithTimestamps()",
    patternTag: "Timestamp Formatter"
  },
  "uc_youtube_ingest:4": {
    primaryFile: "src/Ecosystem.WebAPI/Services/YouTubeIngestionWorker.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "CreateScope() → IArticleService.CreateAsync(Draft) → TaskStore.MarkCompleted()",
    patternTag: "Background Worker"
  },

  // UC-12: Classroom Host Lifecycle
  "uc_classroom_host_lifecycle:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/SessionsController.cs",
    methodSignature: "[Authorize] SessionsController.Create(ClassroomSessionCreateDto { ArticleIds, ArticleUrls })",
    patternTag: "Multi-Article Room"
  },
  "uc_classroom_host_lifecycle:2": {
    primaryFile: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
    methodSignature: "ClassroomSessionService.CreateAsync(hostId, dto, ct) → AdmissionStatus = Approved",
    patternTag: "Host Admission Model"
  },
  "uc_classroom_host_lifecycle:3": {
    primaryFile: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
    secondaryFile: "src/Ecosystem.WebAPI/Controllers/SessionsController.cs",
    methodSignature: "AddArticleAsync(roomCode, dto) | SetActiveArticleAsync(roomCode, articleId)",
    patternTag: "Live URL Playlist"
  },
  "uc_classroom_host_lifecycle:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ClassroomSessionRepository.cs",
    methodSignature: "IUnitOfWork.ClassroomSessions.AddAsync(session { ArticleIdsJson }) → SaveChangesAsync()",
    patternTag: "Playlist Persistence"
  },
  "uc_classroom_host_lifecycle:5": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/ClassroomHub.cs",
    secondaryFile: "src/Ecosystem.WebAPI/Controllers/SessionsController.cs",
    methodSignature: "RespondJoinApproval() / BroadcastActiveArticleChanged() / SetSpotlightMode() | EndSession()",
    patternTag: "SignalR Realtime Sync"
  },

  // UC-13: Classroom Student Join
  "uc_classroom_student_join:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/SessionsController.cs",
    methodSignature: "SessionsController.Join(roomCode) → không cần mật khẩu phòng",
    patternTag: "Passwordless Entry"
  },
  "uc_classroom_student_join:2": {
    primaryFile: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
    secondaryFile: "src/Ecosystem.Domain/Entities/SessionParticipant.cs",
    methodSignature: "JoinSessionAsync() → new SessionParticipant { AdmissionStatus = Pending, CanInteract = false }",
    patternTag: "Waiting Room Gate"
  },
  "uc_classroom_student_join:3": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/ClassroomHub.cs",
    secondaryFile: "src/Ecosystem.WebAPI/Controllers/SessionsController.cs",
    methodSignature: "RequestJoinApproval(roomCode) → POST /participants/admission → JoinApprovalUpdated",
    patternTag: "Host Approval SignalR"
  },
  "uc_classroom_student_join:4": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/ClassroomHub.cs",
    methodSignature: "HandRaise(userId) / CancelHandRaise() → GrantInteractivePermission(roomCode, targetId, 60)",
    patternTag: "60s Interactive Lease"
  },
  "uc_classroom_student_join:5": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/ClassroomPresenceTracker.cs",
    methodSignature: "ClassroomPresenceTracker.SetInteractivePermission() → Clients.Group.SendAsync()",
    patternTag: "RAM Presence Sync"
  },

  // UC-14: Host Admin & Cascade
  "uc_host_admin_cascade:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/UsersController.cs",
    methodSignature: "[Authorize(Policy = AuthConstants.Policies.RequireHost)]",
    patternTag: "Host-Only Guard"
  },
  "uc_host_admin_cascade:2": {
    primaryFile: "src/Ecosystem.Application/Services/UserService.cs",
    methodSignature: "UserService.UpdateUserRoleAsync() / UpdateUserStatusAsync() (cấm tự khóa)",
    patternTag: "Self-Lockout Guard"
  },
  "uc_host_admin_cascade:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/UserRepository.cs",
    methodSignature: "IUnitOfWork.Users.Update(user) → SaveChangesAsync()",
    patternTag: "RBAC Update"
  },
  "uc_host_admin_cascade:4": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/TopicsController.cs",
    methodSignature: "[Authorize(Policy = RequireHost)] TopicsController.Create() | Delete(id)",
    patternTag: "Taxonomy Write Guard"
  },
  "uc_host_admin_cascade:5": {
    primaryFile: "src/Ecosystem.Application/Services/TaxonomyService.cs",
    methodSignature: "TaxonomyService.CreateTopicAsync() | DeleteTopicAsync(id) (Cascading Soft Delete)",
    patternTag: "Cascading Soft Delete"
  },
  "uc_host_admin_cascade:6": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/UnitOfWork.cs",
    methodSignature: "BeginTransactionAsync() → CommitTransactionAsync() / RollbackTransactionAsync()",
    patternTag: "Atomic Hierarchy Tx"
  },

  // SEQ-01..SEQ-10
  "seq_www_pipeline:1": {
    primaryFile: "src/Ecosystem.WebAPI/Program.cs",
    secondaryFile: "src/Ecosystem.WebAPI/Middleware/GlobalExceptionMiddleware.cs",
    methodSignature: "UseForwardedHeaders() → GlobalException → SecurityHeaders → RequestLogging → RequestTiming",
    patternTag: "OWASP Pipeline"
  },
  "seq_www_pipeline:2": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
    methodSignature: "UseCors() → UseRateLimiter() (OnRejected → 429 ProblemDetails + Retry-After)",
    patternTag: "RateLimiter + CORS"
  },
  "seq_www_pipeline:3": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/AuthController.cs",
    methodSignature: "MapControllers() → Action Execution",
    patternTag: "Clean Request Entry"
  },
  "seq_token_reuse:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/AuthController.cs",
    methodSignature: "[EnableRateLimiting(\"auth\")] POST /api/v1/auth/refresh",
    patternTag: "RateLimited Refresh"
  },
  "seq_token_reuse:2": {
    primaryFile: "src/Ecosystem.Application/Services/AuthService.cs",
    methodSignature: "AuthController.RefreshToken() → AuthService.RefreshTokenAsync(token, ct)",
    patternTag: "Token Rotation"
  },
  "seq_token_reuse:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Security/JwtTokenService.cs",
    methodSignature: "JwtTokenService.HashRefreshToken(rawToken) (SHA-256)",
    patternTag: "Hash Lookup"
  },
  "seq_token_reuse:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/RefreshTokenRepository.cs",
    methodSignature: "if (storedToken.IsRevoked) → RevokeAllByUserIdAsync(userId, ct)",
    patternTag: "Reuse Attack Kill-Switch"
  },
  "seq_token_reuse:5": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "UnitOfWork.SaveChangesAsync(ct) → 401 Unauthorized | 200 OK",
    patternTag: "Atomic Revoke/Rotate"
  },
  "seq_optimistic_concurrency:1": {
    primaryFile: "src/Ecosystem.WebAPI/Authorization/ArticleOwnerOrHostHandler.cs",
    methodSignature: "ArticleOwnerOrHostHandler.HandleRequirementAsync(context, req, article)",
    patternTag: "Resource-Based AuthZ"
  },
  "seq_optimistic_concurrency:2": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "ArticlesController.Update(id, dto) → ArticleService.UpdateAsync(id, dto, ct)",
    patternTag: "ConcurrencyToken Check"
  },
  "seq_optimistic_concurrency:3": {
    primaryFile: "src/Ecosystem.Domain/Exceptions/ConcurrencyConflictException.cs",
    secondaryFile: "src/Ecosystem.Application/Services/ArticleService.cs",
    methodSignature: "if (dto.ConcurrencyToken != article.ConcurrencyToken) throw ConcurrencyConflictException (409)",
    patternTag: "Optimistic Concurrency"
  },
  "seq_optimistic_concurrency:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Repositories/ArticleRepository.cs",
    methodSignature: "article.ConcurrencyToken = Guid.NewGuid() + MarkdownBlockExtractor.ExtractBlocks()",
    patternTag: "Token Rotation + Blocks"
  },
  "seq_optimistic_concurrency:5": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/Configurations/ArticleConfiguration.cs",
    methodSignature: "builder.Property(a => a.ConcurrencyToken).IsConcurrencyToken() → SaveChangesAsync()",
    patternTag: "SQL Concurrency Guard"
  },
  "seq_youtube_channel:1": {
    primaryFile: "src/Ecosystem.Infrastructure/Services/InMemoryIngestionQueueAndStore.cs",
    methodSignature: "InMemoryYouTubeIngestionQueue.EnqueueAsync(job) (System.Threading.Channels)",
    patternTag: "Bounded Channel<T>"
  },
  "seq_youtube_channel:2": {
    primaryFile: "src/Ecosystem.Infrastructure/Services/HttpYouTubeTranscriptProvider.cs",
    methodSignature: "IsAllowedCaptionUri(captionUrl) → HttpClient.GetStringAsync(json3/xml)",
    patternTag: "SSRF Defense"
  },
  "seq_youtube_channel:3": {
    primaryFile: "src/Ecosystem.Application/Common/YouTubeTranscriptFormatter.cs",
    methodSignature: "ParseJson3() / ParseTimedTextXml() → FormatToMarkdown()",
    patternTag: "JSON3 + XML Fallback"
  },
  "seq_youtube_channel:4": {
    primaryFile: "src/Ecosystem.WebAPI/Services/YouTubeIngestionWorker.cs",
    methodSignature: "ExecuteAsync() → CreateScope() → IArticleService.CreateAsync(Draft)",
    patternTag: "Scoped Service in Worker"
  },
  "seq_zip_packaging:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/ArticlesController.cs",
    methodSignature: "ArticlesController.ExportZip(Guid id, IArticleZipExportService)",
    patternTag: "Method-Injected Service"
  },
  "seq_zip_packaging:2": {
    primaryFile: "src/Ecosystem.Application/Services/ArticleZipExportService.cs",
    methodSignature: "GetBundleByIdAsync() + Regex extract /api/v1/files/{storedName}",
    patternTag: "Bundle Extraction"
  },
  "seq_zip_packaging:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Files/LocalFileStorageService.cs",
    methodSignature: "OpenDownloadAsync(storedName) → ZipArchiveEntry(\"assets/...\")",
    patternTag: "Safe Stream Copy"
  },
  "seq_zip_packaging:4": {
    primaryFile: "src/Ecosystem.Application/Services/ArticleZipExportService.cs",
    methodSignature: "BuildYamlFrontmatter() + RewriteRelativeAssetLinks() → application/zip",
    patternTag: "Obsidian-Ready ZIP"
  },
  "seq_file_4layer_guard:1": {
    primaryFile: "src/Ecosystem.WebAPI/Extensions/ServiceCollectionExtensions.cs",
    methodSignature: "FormOptions.MultipartBodyLengthLimit = 20MB + Upload RateLimiter",
    patternTag: "Perimeter Size Guard"
  },
  "seq_file_4layer_guard:2": {
    primaryFile: "src/Ecosystem.Application/Common/FileStorageOptions.cs",
    methodSignature: "IOptions<FileStorageOptions> (MaxFileSizeBytes = 5MB, AllowedExtensions)",
    patternTag: "Options Pattern"
  },
  "seq_file_4layer_guard:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Files/LocalFileStorageService.cs",
    methodSignature: "ValidateMagicBytes(header512) + IncrementalHash(SHA256) + Guid.NewGuid()",
    patternTag: "Magic Bytes Verification"
  },
  "seq_collab_crdt:1": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/CollaborationHub.cs",
    methodSignature: "AddSignalR().AddMessagePackProtocol() → CollaborationHub.JoinDocument(articleId)",
    patternTag: "Binary WebSocket"
  },
  "seq_collab_crdt:2": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/CollaborationHub.cs",
    methodSignature: "SendCursorPosition() → Check Spotlight & CanInteract (Audience Cursor Suppression)",
    patternTag: ">95% Packet Reduction"
  },
  "seq_collab_crdt:3": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/MemoryCachePresenceService.cs",
    methodSignature: "IMemoryCache (SlidingExpiration = 30s) + SendCrdtUpdate(byte[] lib0)",
    patternTag: "RAM-Only CRDT Relay"
  },
  "seq_heartbeat_eviction:1": {
    primaryFile: "src/Ecosystem.WebAPI/Services/ClassroomHeartbeatMonitorService.cs",
    methodSignature: "ExecuteAsync() (PeriodicTimer 5s) → Evict stale connections (> 30s)",
    patternTag: "30s Heartbeat Eviction"
  },
  "seq_heartbeat_eviction:2": {
    primaryFile: "src/Ecosystem.WebAPI/Hubs/ClassroomPresenceTracker.cs",
    methodSignature: "RevokeExpiredPermissions() → Clients.Group.SendAsync(\"InteractivePermissionUpdated\")",
    patternTag: "60s Auto-Revoke"
  },
  "seq_heartbeat_eviction:3": {
    primaryFile: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
    methodSignature: "Sync active participant count & permission state",
    patternTag: "Presence Consistency"
  },
  "seq_sweeper_and_seeder:1": {
    primaryFile: "src/Ecosystem.WebAPI/BackgroundServices/ClassroomSessionSweeperService.cs",
    methodSignature: "ClassroomSessionSweeperService.ExecuteAsync() → CloseExpiredOrIdleSessionsAsync()",
    patternTag: "Auto-Close Idle (15m)"
  },
  "seq_sweeper_and_seeder:2": {
    primaryFile: "src/Ecosystem.Application/Services/ClassroomSessionService.cs",
    methodSignature: "session.Status = SessionStatus.Completed; session.IsSpotlightActive = false;",
    patternTag: "Graceful Closure"
  },
  "seq_sweeper_and_seeder:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "UnitOfWork.SaveChangesAsync(ct)",
    patternTag: "EF Core Update"
  },
  "seq_sweeper_and_seeder:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/Seed/KnowledgeCatalogSeeder.cs",
    methodSignature: "KnowledgeCatalogSeeder.SeedCatalog500Async(db) (7 Topics / 38 Aspects / 500 Articles)",
    patternTag: "Idempotent Batch Seed"
  },
  "seq_sweeper_and_seeder:5": {
    primaryFile: "src/Ecosystem.WebAPI/Program.cs",
    methodSignature: "dbContext.Database.MigrateAsync() & DatabaseSeeder.SeedInitialDataAsync()",
    patternTag: "Code-First Migration"
  },
  "seq_diagnostics_lab_student:1": {
    primaryFile: "src/Ecosystem.WebAPI/Controllers/DiagnosticsController.cs",
    secondaryFile: "src/Ecosystem.WebAPI/Controllers/StudentsController.cs",
    methodSignature: "DiagnosticsController.GetLifetimes() | StudentsController.GetAll/Create()",
    patternTag: "Observability + Lab"
  },
  "seq_diagnostics_lab_student:2": {
    primaryFile: "src/Ecosystem.Domain/Entities/Student.cs",
    secondaryFile: "src/Ecosystem.Domain/Common/BaseEntity.cs",
    methodSignature: "new Student(fullName, major, gpa) : BaseEntity",
    patternTag: "BaseEntity Inheritance"
  },
  "seq_diagnostics_lab_student:3": {
    primaryFile: "src/Ecosystem.Infrastructure/Services/DatabaseDiagnosticsService.cs",
    secondaryFile: "src/Ecosystem.Infrastructure/Repositories/StudentRepository.cs",
    methodSignature: "DatabaseDiagnosticsService.GetDiagnosticsAsync() | StudentRepository",
    patternTag: "Clean DAL Separation"
  },
  "seq_diagnostics_lab_student:4": {
    primaryFile: "src/Ecosystem.Infrastructure/Data/ApplicationDbContext.cs",
    methodSignature: "GetAppliedMigrationsAsync() + CountAsync() → ApiResponse<T>",
    patternTag: "Standard Envelope"
  }
};

export function resolveStepCodeDetail(
  flowId: string,
  step: FlowStep,
  edge: ArchitectureEdge | undefined,
  sourceNode: ArchitectureNode | undefined,
  targetNode: ArchitectureNode | undefined
): StepCodeDetail {
  const override = SPECIFIC_STEP_DETAILS[`${flowId}:${step.order}`];
  const srcLabel = sourceNode?.label ?? edge?.source ?? "Source";
  const tgtLabel = targetNode?.label ?? edge?.target ?? "Target";

  return {
    primaryFile:
      step.filePath ??
      override?.primaryFile ??
      sourceNode?.sourcePath ??
      "src/Ecosystem.WebAPI/Program.cs",
    secondaryFile:
      override?.secondaryFile ??
      (targetNode && targetNode.sourcePath !== (override?.primaryFile ?? sourceNode?.sourcePath)
        ? targetNode.sourcePath
        : undefined),
    methodSignature:
      step.method ??
      override?.methodSignature ??
      `${srcLabel} → ${tgtLabel}${edge?.label ? ` (${edge.label})` : ""}`,
    layerTransition: `${srcLabel} → ${tgtLabel}`,
    patternTag: override?.patternTag ?? (edge?.relation ?? "runtime")
  };
}
