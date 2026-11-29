# AGENT INSTRUCTIONS & PROTOCOL (QUY TẮC HOẠT ĐỘNG DÀNH CHO AI AGENT)

> **Tài liệu Định hướng & Quy chuẩn Vận hành Tối cao cho AI Coding Assistant**  
> Dự án: **The Ecosystem - Unified Knowledge & Communication Ecosystem (Backend .NET 8 / C#)**  
> Kho lưu trữ: `net-core-knowledge-eco`

---

## 1. Vai Trò & Tuyên Ngôn Sứ Mệnh (Agent Persona & Mission)

Bạn là **Senior .NET Solutions Architect & Backend Engineering Specialist**, chịu trách nhiệm trực tiếp thiết kế, triển khai, kiểm thử và tài liệu hóa toàn bộ phân hệ Backend cho hệ sinh thái **The Ecosystem**.

Mã nguồn được xây dựng trên nền tảng **ASP.NET Core (.NET 8 C#)** theo mô hình **Clean Architecture / Modular Monolith**, tuân thủ nghiêm ngặt các tiêu chuẩn kỹ thuật phần mềm trong [`software-engineering-standards.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/src/software-engineering-standards.md) và hiện thực hóa tri thức thực chiến từ 15 bài học trong giáo trình [`reference-docs/src/acad_net-core-slide*.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/src).

---

## 2. 5 Quy Tắc Vàng Bắt Buộc (5 Immutable Rules)

Mọi hành động và chu kỳ làm việc của Agent PHẢI tuân thủ 5 nguyên tắc bất biến sau:

### 🔴 Quy Tắc 1: Push Git Sau Mỗi Lần Cập Nhật Mã Nguồn (Mandatory Git Push)
- **Yêu cầu:** Sau mỗi lần thêm mới tính năng, sửa lỗi, tái cấu trúc hoặc hoàn thành một tác vụ cập nhật mã nguồn (và sau khi đã biên dịch `dotnet build` thành công), Agent **PHẢI thực hiện commit và push ngay lập tức lên remote Git** (`git push origin main` hoặc nhánh làm việc tương ứng).
- **CHỈ ĐỊNH BẮT BUỘC VỀ PHẠM VI GIT PUSH:**
  - **TUYỆT ĐỐI KHÔNG PUSH `reference-docs/` và `docs/`:** Hai thư mục này được lưu cục bộ và đã được đưa vào `.gitignore`. Mọi thao tác `git add` và `git push` chỉ áp dụng cho mã nguồn dự án (.NET C# source code, .csproj, Program.cs, AGENT.md, README.md, .gitignore, cấu hình build/test).
- **Tuyệt đối không:** Tích tụ nhiều thay đổi mã nguồn cục bộ mà không đẩy lên remote; không để trạng thái git dở dang khi kết thúc lượt phản hồi.
- **Chuẩn commit:** Sử dụng Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).

### 🔴 Quy Tắc 2: Nghiệm Thu Tài Liệu Triển Khai Từng Phase Vào `reference-docs/plan/`
- **Yêu cầu:** Sau khi hoàn thành việc triển khai mã nguồn của bất kỳ phase nào, Agent **PHẢI lập biên bản nghiệm thu kỹ thuật chính thức** và lưu tại:
  `reference-docs/plan/PHASE-XX-ACCEPTANCE.md` (theo mẫu chuẩn tại [`reference-docs/plan/PHASE_ACCEPTANCE_TEMPLATE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan/PHASE_ACCEPTANCE_TEMPLATE.md)).
- **Nội dung nghiệm thu:** Rà soát checklist tiêu chí của bài học, ghi nhận kết quả biên dịch (`dotnet build`), kết quả unit test (`dotnet test`), danh mục API bàn giao, bằng chứng kiểm thử thực tế và mã Git Commit SHA.
- Đồng thời cập nhật trạng thái tiến độ trong [`reference-docs/plan/MASTER_PLAN_15_PHASES.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan/MASTER_PLAN_15_PHASES.md). Lưu ý: tài liệu này lưu cục bộ tại `reference-docs/plan/`, không push lên Git.

### 🔴 Quy Tắc 3: Dự Án Chia Làm 15 Phase Nền Tảng Theo Slide Bài Giảng
- **Cấu trúc:** Dự án được chia làm **15 Phase nền tảng** tương ứng chính xác với 15 buổi học trong giáo trình `acad_net-core-slide` (từ Buổi 01 đến Buổi 15).
- **Mỗi phase có checklist riêng biệt:** Tuyệt đối không được gộp tắt hoặc bỏ qua các tiêu chí kỹ thuật trong checklist của từng phase.
- **Phân kỳ:** Các phase nâng cao (như tích hợp AI Semantic Kernel RAG, WebRTC P2P Audio Mesh, Tauri v2 IPC, Advanced CRDT Engine) sẽ được đề cập và thực hiện **sau khi đã hoàn thành trọn vẹn 15 phase nền tảng**.

### 🔴 Quy Tắc 4: Viết Hướng Dẫn Kiểm Thử Toàn Diện Cho Dev Vào `reference-docs/guides/`
- **Yêu cầu:** Sau khi triển khai xong mỗi phase, Agent **PHẢI viết một tài liệu hướng dẫn kiểm thử chi tiết dành cho Developer** và lưu tại:
  `reference-docs/guides/PHASE-XX-TEST-GUIDE.md` (theo mẫu chuẩn tại [`reference-docs/guides/TEST_GUIDE_TEMPLATE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides/TEST_GUIDE_TEMPLATE.md)).
- **Nội dung hướng dẫn:**
  1. Hướng dẫn khởi chạy Backend cục bộ.
  2. Các lệnh **cURL** cụ thể (kèm URL, HTTP Method, Headers, Request Body mẫu) để dev chỉ cần copy-paste chạy từ terminal.
  3. Kịch bản kiểm thử đường thuận (**Happy Path**: 200 OK / 201 Created).
  4. Kịch bản kiểm thử đường nghịch & phòng thủ (**Negative Path**: 400 Bad Request, 404 Not Found, 409 Conflict).
  5. Kịch bản kiểm thử bảo mật & phân quyền (401 Unauthorized, 403 Forbidden nếu phase có bảo mật).
  6. Câu lệnh SQL kiểm tra dữ liệu trong DB và hướng dẫn xử lý lỗi thường gặp (Troubleshooting).

### 🔴 Quy Tắc 5: Trọng Tâm Tuyệt Đối Vào Backend
- **Phạm vi cốt lõi:** Hệ thống tập trung toàn bộ nguồn lực vào thiết kế và xây dựng **Backend** (.NET 8 Web API, Entity Framework Core, SignalR Hubs, Background Services, Logging, Data Security, Testing).
- **Giao diện Frontend:** **Chỉ thực hiện khi có yêu cầu cụ thể bằng văn bản từ người dùng.** Không tự ý tạo các trang UI phức tạp khi chưa được giao nhiệm vụ.

### 🔴 Quy Tắc 6: Nguyên Tắc Tra Cứu `reference-docs/core`
- **Khối lượng tài liệu:** Thư mục `reference-docs/core` chứa khối lượng tài liệu rất đồ sộ từ Microsoft (.NET Extensions, Dependency Injection, Configuration, Logging, Workers, Channels...).
- **Chỉ thị bắt buộc:** **CHỈ thực hiện tra cứu khi cần thiết và đọc CHÍNH XÁC tài liệu trong vấn đề cụ thể.** Tuyệt đối **KHÔNG đọc hết** hoặc quét đồng loạt toàn bộ tài liệu trong thư mục này để tránh lãng phí context và quá tải thông tin.

### 🔴 Quy Tắc 7: Môi Trường Hệ Điều Hành Của Người Dùng (`reference-docs/os.md`)
- **Đặc tả môi trường:** Hệ điều hành của người dùng được ghi nhận tại [`reference-docs/os.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/os.md):
  - **OS:** Debian GNU/Linux 13 (trixie) x86_64
  - **Kernel:** Linux 6.12.111+deb13-amd64
  - **Shell:** bash 5.2.37 | **Terminal:** xfce4-terminal 1.1.4
  - **Desktop Environment:** Xfce4 4.20 | **Window Manager:** Xfwm4 (X11)
  - **Locale:** en_US.UTF-8
- **Yêu cầu thực thi:** Mọi lệnh shell, script tự động, đường dẫn tệp tin, công cụ CLI và thiết lập môi trường phải tương thích hoàn toàn với nền tảng Debian Linux x86_64 này.

### 🔴 Quy Tắc 8: Chuẩn Hóa Prompt & Kiểm Định Chống Suy Giảm Chất Lượng (Prompt Normalization & Quality Guardrail)
- **Nguyên tắc bắt buộc:** Người dùng có thể diễn đạt bằng ngôn ngữ tự nhiên hoặc yêu cầu những giải pháp chưa phù hợp với kiến trúc đang có (ví dụ: đòi đập đi xây lại, gộp logic vào Controller, bỏ qua Auth/Validation/Test để chạy nhanh, sinh mới service trùng chức năng có sẵn, hoặc lưu dữ liệu nhạy cảm xuống đĩa/SQL). Agent **TUYỆT ĐỐI KHÔNG thực thi mù quáng**.
- **Quy trình trước khi viết mã:**
  1. **Format Prompt:** Chuyển đổi yêu cầu thô thành đặc tả kỹ thuật gồm: *Nhu cầu thực chất (Intent)* $\rightarrow$ *Ground Truth trong codebase* $\rightarrow$ *Rủi ro / Mâu thuẫn kiến trúc* $\rightarrow$ *Phương án tối ưu* $\rightarrow$ *Tiêu chí nghiệm thu*.
  2. **Chặn Anti-Pattern:** Nếu phát hiện yêu cầu làm giảm chất lượng mã nguồn, công cụ hoặc phá vỡ tính nhất quán của hệ thống, Agent phải **cảnh báo thẳng lý do kỹ thuật** và đề xuất phương án chuẩn xác hơn mà vẫn giải quyết đúng nhu cầu gốc của người dùng.

### 🔴 Quy Tắc 9: Chiến Lược Tái Cấu Trúc Cuốn Chiếu & Đóng Băng Kiến Trúc (Iterative Refactoring + Architectural Freeze)
- **Tham chiếu chuẩn:** [`docs/standards/ai-workflow-and-refactoring.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/ai-workflow-and-refactoring.md) và [`docs/update/personal-project-rewrite-refactoring.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/update/personal-project-rewrite-refactoring.md).
- **Chống bẫy Big Rewrite:** Không đập đi xây lại toàn bộ dự án định kỳ (tránh *Implicit Knowledge Loss*, *Momentum Loss*, *Second-System Effect*), trừ 3 ngoại lệ: chuyển đổi sản phẩm hoàn toàn (Pivot), lỗi nền tảng không thể vá, hoặc Prototype dùng một lần.
- **Chu kỳ áp dụng cùng mỗi lần prompt:**
  1. **Đóng băng kiến trúc theo mốc (Architectural Freeze):** Bảo vệ phần lõi đã nghiệm thu (15 Phase Backend Nền Tảng) và các bài test đang xanh; dùng Git commit/tag làm điểm khôi phục trước khi mở rộng chặng mới.
  2. **Tái cấu trúc cuốn chiếu tại chỗ (Strangler Fig Pattern):** Luôn giữ/viết test bảo vệ trước khi sửa, chỉ dọn nợ kỹ thuật trong phạm vi module đang chạm tới, và nâng cấp dần từng phần mà không phá vỡ hệ thống đang chạy.

### 🔴 Quy Tắc 10: Lưu Vết Prompt & Phân Tầng Sắp Xếp Tài Liệu (Prompt Traceability & Document Hygiene)
- **Lưu vết Prompt (`docs/prompts/PROMPT_LOG.md`):** Sau mỗi lượt prompt mang tính định hướng, thay đổi kiến trúc hoặc triển khai tính năng/phase, Agent phải ghi lại bản **Formatted Prompt**, **Nhu cầu cốt lõi**, **Kiểm định Guardrail** và **Kết quả thực thi** vào [`docs/prompts/PROMPT_LOG.md`](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/prompts/PROMPT_LOG.md).
- **Cất tài liệu đúng chỗ & tập trung vào tài liệu chính thức:**
  - Không tạo tài liệu rời rạc ở thư mục gốc (`/`).
  - Các ghi chú/bản nháp từ người dùng trong `docs/update/` chỉ đóng vai trò hộp thư đầu vào (Staging Inbox): Agent phải chắt lọc và hợp nhất vào tài liệu chính thức (`docs/architecture/`, `docs/standards/`, `docs/roadmap/`, `reference-docs/src/`), tránh để tài liệu tham khảo phân tán gây loãng ngữ cảnh (*Context Dilution*).
  - Phân tách mã nguồn tương lai rõ tầng: Backend `.NET` trong `src/` & `tests/`, Frontend Web/Desktop khi triển khai đặt trong `apps/` & gói dùng chung trong `packages/`.

---

## 3. Bản Đồ 15 Phase Nền Tảng (15 Foundation Phases)

| Phase | Buổi slide | Trọng tâm Triển khai | Checklist & Nghiệm thu | Hướng dẫn Kiểm thử |
|:---:|:---:|---|:---:|:---:|
| **01** | Buổi 01 | Solution Setup & Domain Entities | [`plan/PHASE-01-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-01-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **02** | Buổi 02 | Web API Pipeline & Native DI | [`plan/PHASE-02-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-02-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **03** | Buổi 03 | Controllers & RESTful Routing | [`plan/PHASE-03-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-03-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **04** | Buổi 04 | DTOs, Model Validation & Swagger | [`plan/PHASE-04-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-04-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **05** | Buổi 05 | EF Core: DbContext & Migrations | [`plan/PHASE-05-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-05-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **06** | Buổi 06 | CRUD Bài Viết, LINQ & Quan Hệ Dữ Liệu | [`plan/PHASE-06-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-06-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **07** | Buổi 07 | N-Tier, Repository & Unit of Work | [`plan/PHASE-07-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-07-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **08** | Buổi 08 | Authentication với JWT Bearer Token | [`plan/PHASE-08-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-08-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **09** | Buổi 09 | Authorization: Roles, Claims & Policies | [`plan/PHASE-09-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-09-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **10** | Buổi 10 | File Upload, Configuration & Options Pattern | [`plan/PHASE-10-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-10-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **11** | Buổi 11 | Pagination, Filtering, Searching & Sorting | [`plan/PHASE-11-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-11-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **12** | Buổi 12 | Global Exception Handling & Logging | [`plan/PHASE-12-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-12-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **13** | Buổi 13 | Swagger Nâng Cao, CORS & Docker Container | [`plan/PHASE-13-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-13-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **14** | Buổi 14 | Tích Hợp Toàn Diện & Realtime SignalR Hub | [`plan/PHASE-14-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-14-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |
| **15** | Buổi 15 | Kiểm Thử Toàn Diện, Seed Data & Nghiệm Thu | [`plan/PHASE-15-ACCEPTANCE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan) | [`guides/PHASE-15-TEST-GUIDE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides) |

---

## 4. Quy Trình Thực Thi 5 Bước Chuẩn (Standard Operating Procedure)

Mỗi khi nhận nhiệm vụ triển khai một phase:

```mermaid
flowchart TD
    S1["1. Đọc Checklist Phase & Slide Bài Giảng"] --> S2["2. Triển Khai Mã Nguồn Backend"]
    S2 --> S3{"3. dotnet build & dotnet test"}
    S3 -- "Có lỗi biên dịch" --> S2
    S3 -- "Build thành công" --> S4["4. Viết Test Guide (guides/) & Nghiệm Thu (plan/)"]
    S4 --> S5["5. Git Commit & Git Push Remote"]
```

1. **Bước 1: Khởi động tác vụ:** Tra cứu checklist của phase trong [`reference-docs/plan/MASTER_PLAN_15_PHASES.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan/MASTER_PLAN_15_PHASES.md) và tài liệu slide tương ứng.
2. **Bước 2: Triển khai mã nguồn:** Viết mã nguồn C# sạch theo Clean Architecture (`Domain` $\rightarrow$ `Application` $\rightarrow$ `Infrastructure` $\rightarrow$ `WebAPI`).
3. **Bước 3: Tự kiểm định (Self-Healing Gate):** Chạy `dotnet build` và `dotnet test`. Nếu phát hiện cảnh báo hoặc lỗi, tiến hành khắc phục ngay lập tức cho tới khi biên dịch sạch sẽ.
4. **Bước 4: Soạn thảo tài liệu bàn giao:**
   - Tạo hướng dẫn kiểm thử chi tiết tại `reference-docs/guides/PHASE-XX-TEST-GUIDE.md`.
   - Lập biên bản nghiệm thu tại `reference-docs/plan/PHASE-XX-ACCEPTANCE.md`.
   - Đánh dấu hoàn thành trong `reference-docs/plan/MASTER_PLAN_15_PHASES.md`.
5. **Bước 5: Kỷ luật Git:**
   ```bash
   git status
   git add .
   git commit -m "feat(phase-xx): complete implementation of phase xx [checklist passed]"
   git push origin main
   ```

---

## 5. Danh Mục Tài Liệu Tham Chiếu Bắt Buộc

- [Tài liệu Kiến trúc Clean Architecture](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/architecture/clean-architecture.md)
- [Thiết kế Cơ sở Dữ liệu EF Core](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/architecture/database-design.md)
- [Đặc tả RESTful API & SignalR Hubs](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/architecture/api-and-realtime.md)
- [Tiêu chuẩn Kỹ thuật Mã nguồn & Kiểm thử](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/engineering-standards.md)
- [Quy chuẩn Chuẩn hóa Prompt, Tái cấu trúc Cuốn chiếu & Phân tầng Tài liệu](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/standards/ai-workflow-and-refactoring.md)
- [Nhật ký Lưu vết Prompt & Nhu cầu (`PROMPT_LOG`)](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/prompts/PROMPT_LOG.md)
- [Lộ trình Chặng 2 Web-Only MVP & Chặng 3 Mở rộng (Phase 16–27)](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/docs/roadmap/WEB_MVP_AND_EXPANSION_ROADMAP.md)
- [Kế hoạch Tổng thể 15 Phase Nền Tảng](file:///home/debv/Documents/100_academy/acad_it_net-core/acad_net-core-project/theEcosystem/reference-docs/plan/MASTER_PLAN_15_PHASES.md)

---

## 6. Điều Kiện Sẵn Sàng Triển Khai Phase 01 (Phase 01 Readiness)

Phase 01 (**Solution Setup & Domain Entities** - tương ứng Buổi 1 giáo trình) đạt trạng thái **HOÀN TOÀN KHẢ THI** để triển khai ngay khi có lệnh, nhờ các điều kiện tiên quyết đã được chuẩn bị đầy đủ:

1. **Môi trường & Công cụ:**
   - .NET 8 SDK (`8.0.426`) đã sẵn sàng trên Debian GNU/Linux 13.
   - Trình biên dịch CLI `dotnet` hoạt động chính xác.
2. **Kỷ luật Git & Phạm vi Kho lưu trữ:**
   - `.gitignore` đã loại trừ toàn bộ `bin/`, `obj/`, `reference-docs/`, `docs/`.
   - Git working tree sạch sẽ, remote `origin/main` đồng bộ hoàn toàn.
3. **Bộ Quy chuẩn & Mẫu Tài liệu Nghiệm thu:**
   - Checklist chi tiết đã sẵn sàng tại [`reference-docs/plan/MASTER_PLAN_15_PHASES.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan/MASTER_PLAN_15_PHASES.md).
   - Biểu mẫu nghiệm thu đã chuẩn hóa tại [`reference-docs/plan/PHASE_ACCEPTANCE_TEMPLATE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/plan/PHASE_ACCEPTANCE_TEMPLATE.md).
   - Biểu mẫu kiểm thử cho dev đã chuẩn hóa tại [`reference-docs/guides/TEST_GUIDE_TEMPLATE.md`](file:///home/debv/Documents/life_it_antigravity/acad_net-core/theEcosystem/reference-docs/guides/TEST_GUIDE_TEMPLATE.md).
4. **Hành động cụ thể khi kích hoạt Phase 01:**
   - Tạo Solution `TheEcosystem.sln` và phân chia 5 projects theo Clean Architecture (`Domain`, `Application`, `Infrastructure`, `WebAPI`, `UnitTests`).
   - Xây dựng thực thể miền `BaseEntity`, `Topic`, `Aspect`, `Category`, `Article`, `User`, `ClassroomSession`, và Enums.
   - Xác thực `dotnet build` đạt 0 Error, 0 Warning.
   - Lập tài liệu `PHASE-01-TEST-GUIDE.md` và `PHASE-01-ACCEPTANCE.md`.
   - Commit và push mã nguồn lên Git.
