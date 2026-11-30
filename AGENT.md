# AGENT.md — Quy Chuẩn Vận Hành & Kiến Thức Nền Tảng Dự Án The Ecosystem

> **Tài liệu này là quy chuẩn bắt buộc đối với mọi AI Agent / Developer tham gia phát triển dự án.**  
> Mọi thay đổi mã nguồn, kiến trúc, giao diện hay cấu hình đều phải tuân thủ các nguyên tắc bất biến dưới đây.  
> Phiên bản cũ trước đợt đồng bộ Full-Stack được lưu trữ tại [`docs/archive/2026-11-30-pre-fullstack-sync/AGENT.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/archive/2026-11-30-pre-fullstack-sync/AGENT.md).

---

## 1. Bối Cảnh & Bản Chất Dự Án

- **Tên dự án:** **The Ecosystem** *(Unified Knowledge & Communication Ecosystem)*
- **Kho lưu trữ (Repository):** `net-core-knowledge-eco` (`git@github.com:mjjyv/net-core-knowledge-eco.git`)
- **Kiến trúc tổng thể:** **Full-Stack Modular Monorepo**
  - **Backend (`src/`, `tests/`):** ASP.NET Core Web API (.NET 8 / C#), **Clean Architecture** (`Domain -> Application -> Infrastructure -> WebAPI`), EF Core 8 (SQLite / SQL Server), SignalR (`ClassroomHub`, `CollaborationHub`) với MessagePack, JWT + Role/Policy Authorization (`Host`, `Presenter`, `Audience`), Background Services (`YouTubeIngestion`).
  - **Frontend (`apps/open-knowledge-web/`):** Next.js 15 (App Router), React 19, Tailwind CSS v4, TipTap v2 (Obsidian-style Live Preview + Markdown + Image Upload), Yjs CRDT (`yjs`), KaTeX, Mermaid, Shiki, Playwright E2E.
  - **Shared Packages (`packages/`):** `@ecosystem/contracts` (TypeScript DTOs + `EcosystemApiClient` + Single-Flight Refresh), `@ecosystem/pkm-core` (IndexedDB Local-First Vault theo từng tài khoản, Wiki-link parser/backlinks, client search), `@ecosystem/rich-content` (CommonMark/GFM parser + KaTeX + Mermaid + SandboxedIframe).
- **Trạng thái hiện tại:** Đã hoàn thành **Chặng 1 (Phases 01–15 Backend Foundation)**, **Chặng 2 (Phases 16–23 Web-Only MVP & Full-Stack Expansion)**, đợt **Cập nhật toàn diện UI/UX & Dark Mode** (`Editorial Paper` Light / `Deep Ink Charcoal` Dark), nâng cấp **Classroom** (thoát phòng, hoàn tác giơ tay, phân quyền CRDT), **PKM Workspace** (kho riêng theo user, TipTap Live Preview, danh sách chuẩn, kéo sidebar, mở rộng 100%, xuất bản trực tiếp), và **Article Metadata + Heart Like**.

---

## 2. Nguyên Tắc Bất Biến (Mandatory Rules)

### Quy Tắc 1: Kỷ Luật Git Commit & Push Liên Tục
- **Mọi thay đổi mã nguồn sau khi biên dịch và kiểm thử thành công ĐỀU PHẢI được commit và push lên remote repository (`origin/main`).**
- Tuân thủ định dạng **Conventional Commits** (`feat(...)`, `fix(...)`, `docs(...)`, `test(...)`, `refactor(...)`, `chore(...)`).
- Không bao giờ để thay đổi đã hoàn thiện nằm cục bộ mà chưa push; **tuyệt đối không** force-add `docs/` hoặc `reference-docs/` (hai thư mục này nằm trong `.gitignore` và chỉ lưu trữ cục bộ).

### Quy Tắc 2: Giao Thức Chuẩn Hóa Prompt & Chống Suy Giảm Chất Lượng
- **Bắt buộc** chuẩn hóa mọi yêu cầu tự nhiên của người dùng thành **đặc tả kỹ thuật** trước khi triển khai, đối soát với Ground Truth trong codebase để tránh lệch đường dẫn, symbol hoặc vi phạm kiến trúc.
- **Bắt buộc** phản biện và chặn các đề xuất làm giảm chất lượng (ví dụ: bỏ validation, phá vỡ `ProblemDetails`, bypass quyền `Host`/`Presenter`, hardcode secret, phá chuẩn UI/UX).
- Ghi nhật ký các quyết định và mốc quan trọng vào [`PROMPT_LOG.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/prompts/PROMPT_LOG.md) (cục bộ).

### Quy Tắc 3: Tái Cấu Trúc Cuốn Chiếu & Đóng Băng Kiến Trúc
- **Không đập đi xây lại toàn bộ (No Big-Bang Rewrite)** khi hệ thống đang chạy ổn định và có test bảo vệ.
- Thực hiện nâng cấp theo từng module nhỏ (Strangler / Iterative Refactoring), giữ nguyên các hợp đồng API/Contracts đã ổn định và bổ sung unit/E2E test trước hoặc song hành với thay đổi.

### Quy Tắc 4: Trung Thực & Kiểm Chứng Thực Tế (Zero Hallucination)
- Không trích dẫn đường dẫn, tên class, tên hàm, hoặc kết quả test từ trí nhớ khi chưa kiểm tra thực tế trên workspace.
- Mọi thay đổi chỉ được coi là hoàn tất sau khi chạy trực tiếp các lệnh kiểm tra tương ứng (`dotnet test`, `pnpm -r test`, `next build`, Playwright E2E khi đụng tới luồng UI) và xác nhận kết quả xanh thực sự.

### Quy Tắc 5: Chuẩn Kiến Trúc Full-Stack & Hệ Thống Thiết Kế UI/UX
- **Backend Clean Architecture:** Giữ chặt quy tắc phụ thuộc một chiều `WebAPI -> Infrastructure -> Application -> Domain`. Mọi lỗi API trả về chuẩn RFC 7807 `ProblemDetails`; mọi DTO mới phải khớp `AutoMapperTests` và `SqlServer2022SchemaCompatibilityTests` khi thay đổi schema EF Core.
- **Frontend & UI/UX:** Mọi trang web và component mới phải tuân thủ [`docs/standards/ui-ux-design-system.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/ui-ux-design-system.md):
  - Hỗ trợ song song Light Mode (`#FAF9F6` Editorial Paper) và Dark Mode (`#0B0F14` Deep Ink Charcoal) thông qua CSS variables (`--bg-canvas`, `--bg-surface`, `--text-primary`, `--accent-primary`).
  - Màu nhấn chủ đạo là Editorial Teal (`#0F766E` / `#2DD4BF`), không dùng tím/indigo AI cliché; mỗi trang chỉ có duy nhất một thẻ `<h1>`.
  - Chế độ soạn thảo `Trực quan` phải đồng bộ thẩm mỹ với `Xem trước`, hiển thị đầy đủ danh sách (`ul`/`ol`), hình ảnh và cú pháp Markdown khi chọn khối.

---

## 3. Bản Đồ Kho Tri Thức & Cấu Trúc Dự Án

### 3.1. Mã nguồn & Kiểm thử (Tracked in Git)
```plaintext
theEcosystem/
├── AGENT.md                        # Quy chuẩn vận hành AI Agent (tệp này)
├── README.md                       # Tổng quan dự án & hướng dẫn chạy Full-Stack
├── TheEcosystem.sln                # Solution .NET 8
├── package.json / pnpm-workspace.yaml
├── src/
│   ├── Ecosystem.Domain/           # Entities, Enums, Exceptions, Interfaces
│   ├── Ecosystem.Application/      # Services, DTOs, Validators, Mappings
│   ├── Ecosystem.Infrastructure/   # EF Core DbContext, Migrations, SignalR Hubs, Identity, Files
│   └── Ecosystem.WebAPI/           # Controllers, Middleware, Program.cs
├── tests/
│   ├── Ecosystem.UnitTests/        # xUnit + Moq + FluentAssertions + Schema/AutoMapper tests
│   └── Ecosystem.IntegrationTests/ # WebApplicationFactory Integration Tests
├── packages/
│   ├── contracts/                  # TypeScript API DTOs & EcosystemApiClient
│   ├── pkm-core/                   # Per-user IndexedDB Local-First Vault & Wiki-links
│   └── rich-content/               # CommonMark/GFM + KaTeX + Mermaid + SandboxedIframe
└── apps/
    └── open-knowledge-web/         # Next.js 15 App Router Web Portal + Playwright E2E
```

### 3.2. Tài liệu Kỹ thuật & Tham khảo (Local `.gitignore`)
- **Mục lục tài liệu:** [`docs/README.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/README.md)
- **Kiến trúc:**
  - [`docs/architecture/clean-architecture.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/architecture/clean-architecture.md)
  - [`docs/architecture/database-design.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/architecture/database-design.md)
  - [`docs/architecture/api-and-realtime.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/architecture/api-and-realtime.md)
- **Tiêu chuẩn & Lộ trình:**
  - [`docs/standards/ui-ux-design-system.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/ui-ux-design-system.md)
  - [`docs/standards/engineering-standards.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/engineering-standards.md)
  - [`docs/standards/ai-workflow-and-refactoring.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/ai-workflow-and-refactoring.md)
  - [`docs/roadmap/WEB_MVP_AND_EXPANSION_ROADMAP.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/roadmap/WEB_MVP_AND_EXPANSION_ROADMAP.md)
  - [`reference-docs/`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/reference-docs) (bài giảng gốc & biên bản nghiệm thu Phase 01–23)

---

## 4. Cổng Kiểm Định Trước Khi Kết Thúc Tác Vụ (Verification Gate)

Mỗi lần hoàn tất thay đổi mã nguồn, AI Agent cần kiểm tra và báo cáo trung thực kết quả thực chạy:
1. **Backend:** `dotnet test tests/Ecosystem.UnitTests/Ecosystem.UnitTests.csproj` (100% pass).
2. **Packages & Web:** `pnpm -r test` và `pnpm --filter @ecosystem/open-knowledge-web build` (0 lỗi TypeScript/Next.js).
3. **E2E (khi sửa UI/API tương tác):** Chạy `pnpm --filter @ecosystem/open-knowledge-web test:e2e` trên cổng tách biệt (ví dụ `5099` / `5174`) để không làm gián đoạn server dev người dùng đang mở.
4. **Git Push:** Commit sạch sẽ các file theo dõi và `git push origin main`.
