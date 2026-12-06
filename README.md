# The Ecosystem — Unified Knowledge & Communication Ecosystem

> **Hệ Sinh Thái Tri Thức & Giao Tiếp Hợp Nhất (Full-Stack .NET 8 Clean Architecture + Next.js 15)**  
> Kho lưu trữ: `net-core-knowledge-eco`  
> Kiến trúc: **Clean Architecture Backend + Modular TypeScript Monorepo**

---

## 1. Giới Thiệu Dự Án

**The Ecosystem** là hệ sinh thái tri thức giải quyết **Nghịch lý Phân mảnh Thông tin (Information Fragmentation Paradox)** bằng cách hợp nhất 3 phân hệ trên cùng một nền tảng:

1. **Sổ tay cá nhân ưu tiên cục bộ (Local-First PKM Workspace):** Lưu trữ ghi chú Markdown theo từng tài khoản trong IndexedDB (`@ecosystem/pkm-core`), liên kết hai chiều `[[Wiki-links]]`, tìm kiếm toàn văn phía client, trình soạn thảo TipTap Live Preview (cùng `Markdown` & `Xem trước`) và xuất bản trực tiếp lên Thư viện.
2. **Không gian cộng tác & lớp học tương tác thời gian thực (Classroom & CRDT Hub):** Phòng học trực tuyến qua **ASP.NET Core SignalR + MessagePack**, hỗ trợ Spotlight Mode, Giơ tay phát biểu (có hoàn tác), phân quyền Đồng biên tập CRDT (`Yjs`), nút thoát phòng an toàn và chat/presence.
3. **Cổng thư viện tri thức cộng đồng mở (Open Knowledge Hub):** Cây tri thức phân cấp 4 tầng (`Topic -> Aspect -> Category -> Article`), hỗ trợ Shiki code highlighting, KaTeX, Mermaid, gói đồng bộ ngoại tuyến `ecosystem://bundle` / `.zip`, metadata học thuật đầy đủ và tương tác thích bài viết (`Heart`).

---

## 2. Ngăn Xếp Công Nghệ (Full-Stack Tech Stack)

### Backend (`.NET 8 / C#`)
- **Framework:** ASP.NET Core Web API (.NET 8.0), Clean Architecture (`Domain -> Application -> Infrastructure -> WebAPI`)
- **ORM & CSDL:** Entity Framework Core 8 (SQLite dev / SQL Server compatibility), AutoMapper, Fluent API
- **Realtime:** ASP.NET Core SignalR (`ClassroomHub`, `CollaborationHub`), MessagePack binary protocol
- **Bảo mật:** ASP.NET Core Identity, JWT Bearer + Refresh Token Rotation, Role & Policy Authorization (`Host`, `Presenter`, `Audience`)
- **Kiểm thử:** xUnit, Moq, FluentAssertions, `WebApplicationFactory`

### Frontend & Shared Packages (`Next.js 15 / TypeScript`)
- **Web Portal (`apps/open-knowledge-web/`):** Next.js 15 App Router, React 19, Tailwind CSS v4, Editorial Paper (Light) & Deep Ink Charcoal (Dark) Design System
- **Editor & Rich Content:** TipTap v2 (Obsidian-style Live Preview + Image Node + Active Markdown Inspector), `yjs`, `katex`, `mermaid`, `shiki`, `lucide-react`
- **Shared Packages:** `@ecosystem/contracts`, `@ecosystem/pkm-core`, `@ecosystem/rich-content`
- **Kiểm thử:** Vitest (unit tests cho packages) & Playwright (E2E browser tests)

---

## 3. Cấu Trúc Kho Lưu Trữ (Repository Structure)

```plaintext
theEcosystem/
├── AGENT.md                        # Quy chuẩn vận hành & nguyên tắc bất biến cho AI Agent
├── README.md                       # Tài liệu tổng quan dự án (tệp này)
├── TheEcosystem.sln                # .NET 8 Solution
├── package.json / pnpm-workspace.yaml
│
├── src/                            # Backend (.NET 8 Clean Architecture)
│   ├── Ecosystem.Domain/           # Entities, Enums, Exceptions, Interfaces
│   ├── Ecosystem.Application/      # Services, DTOs, Mappings, Validators
│   ├── Ecosystem.Infrastructure/   # EF Core DbContext, Migrations, SignalR, Identity, Files
│   └── Ecosystem.WebAPI/           # Controllers, Middleware, Program.cs
│
├── tests/                          # Backend Unit & Integration Tests
│   └── Ecosystem.UnitTests/        # xUnit, Moq, FluentAssertions & WebApplicationFactory Integration Tests
│
├── packages/                       # Shared TypeScript Packages
│   ├── contracts/                  # DTOs & EcosystemApiClient
│   ├── pkm-core/                   # Local-First IndexedDB Vault & Wiki-link Graph
│   └── rich-content/               # Markdown + KaTeX + Mermaid + Shiki Renderer
│
└── apps/
    └── open-knowledge-web/         # Next.js 15 Web Portal & Playwright E2E
```

*(Lưu ý: `docs/` và `reference-docs/` chứa tài liệu thiết kế chi tiết và hồ sơ nghiệm thu từng phase, được cấu hình `.gitignore` cục bộ.)*

---

## 4. Hướng Dẫn Cài Đặt & Khởi Chạy

### Yêu cầu tiên quyết
- **.NET 8 SDK** (`dotnet --version`)
- **Node.js 22+** & **pnpm 9+** (`node -v`, `pnpm -v`)

### 1. Khởi chạy Backend API
```bash
dotnet restore
dotnet build
dotnet run --project src/Ecosystem.WebAPI --urls http://127.0.0.1:5086
```
- Scalar / Swagger API Docs: `http://127.0.0.1:5086/scalar/v1` và `http://127.0.0.1:5086/swagger`

### 2. Khởi chạy Frontend Web Portal
```bash
pnpm install
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:5086 \
API_BASE_URL=http://127.0.0.1:5086 \
pnpm --filter @ecosystem/open-knowledge-web dev --port 3195
```
- Truy cập Web Portal: `http://127.0.0.1:3195`

### 3. Chạy Kiểm Thử Toàn Hệ Thống
```bash
# Backend Unit Tests
dotnet test tests/Ecosystem.UnitTests/Ecosystem.UnitTests.csproj

# Frontend Packages Unit Tests & Next.js Production Build
pnpm -r test
pnpm --filter @ecosystem/open-knowledge-web build
```

---

## 5. Kỷ Luật Phát Triển

1. **Push Git sau mỗi lần cập nhật:** Mọi thay đổi mã nguồn sau khi biên dịch và kiểm thử thành công phải được commit theo **Conventional Commits** và push lên `origin/main`.
2. **Bảo vệ tính toàn vẹn:** Không bỏ qua validation, không làm suy giảm bảo mật phân quyền (`Host`/`Presenter`/`Audience`), và tuân thủ hệ thống thiết kế Light/Dark Mode.
