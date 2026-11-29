# Kiểm toán dữ liệu The Ecosystem

Ngày 29/11/2026 · Nhánh `ndn/dev3`

**Tệp SQLite tìm thấy có 3 tài khoản, 2 bài viết đã xuất bản, 2 Topic, 2 Aspect, 3 Category và 2 Student.** Tệp này mới ghi nhận migration khởi tạo. Source trên nhánh hiện tại đã có migration Phase 16 và seeder mở rộng. Chưa có bằng chứng server trong phiên Swagger của bạn đang kết nối tệp này.

## 1. Tổng quan database

- Tệp đã đọc: `src/Ecosystem.WebAPI/theEcosystem.db`, 151.552 byte, sửa lần cuối 17:24:27 ngày 27/11/2026 giờ Việt Nam.
- `appsettings.json` và `appsettings.Development.json` cấu hình SQLite với `ConnectionStrings:DefaultConnection = Data Source=theEcosystem.db`. Production kế thừa cấu hình nền nếu không có override. Infrastructure cũng có nhánh SQL Server.
- Đường dẫn tương đối phụ thuộc thư mục làm việc của tiến trình. Launch profile, cấu hình theo môi trường, tham số CLI hoặc biến `DatabaseProvider`, `ConnectionStrings__DefaultConnection` có thể thay đổi kết nối. Không tìm thấy biến tương ứng trong shell kiểm toán, nhưng shell này không đại diện cho môi trường của server.
- Đọc tệp bằng SQLite `readOnly` và URI `immutable=1`. Không thấy tệp WAL/SHM đi kèm trong project tại thời điểm kiểm tra. Chỉ thực hiện truy vấn đọc. Không chạy ứng dụng, migration hoặc seeder.

## 2. Toàn bộ bảng và số lượng bản ghi

| Bảng | Công dụng | Số dòng | Xóa mềm | Khóa chính | Khóa ngoại |
|---|---|---:|---:|---|---|
| Articles | Bài Markdown | 2 | 0 | Id | AuthorId → Users.Id, CategoryId → Categories.Id |
| Aspects | Khía cạnh | 2 | 0 | Id | TopicId → Topics.Id |
| Categories | Chuyên mục | 3 | 0 | Id | AspectId → Aspects.Id |
| ClassroomSessions | Phiên lớp học | 0 | 0 | Id | HostId → Users.Id |
| RefreshTokens | Phiên làm mới đăng nhập | 0 | 0 | Id | UserId → Users.Id |
| Students | Dữ liệu bài thực hành | 2 | 0 | Id | — |
| Topics | Chủ đề | 2 | 0 | Id | — |
| Users | Tài khoản | 3 | 0 | Id | — |
| __EFMigrationsHistory | Lịch sử migration EF Core | 1 | — | MigrationId | — |

Tất cả bảng nghiệp vụ có `CreatedAt`, `UpdatedAt` và `IsDeleted`. `ClassroomSessions` và `RefreshTokens` **đang trống**. `ArticleBlocks` và `SessionParticipants` **chưa tồn tại trong tệp này**. Hai bảng sau được định nghĩa trong migration `20261129121633_Phase16SchemaV2` của source hiện tại.

## 3. Dữ liệu chi tiết

### Bài viết

| Tiêu đề | Slug | Category | Tác giả | Trạng thái | CreatedAt (UTC theo code) | UpdatedAt | Độ dài Markdown |
|---|---|---|---|---|---|---|---:|
| Hướng Dẫn Thiết Kế Solution Chuẩn Clean Architecture Trong .NET 8 | huong-dan-thiet-ke-solution-chuan-clean-architecture-trong-net-8 | Clean Architecture & CQRS | admin_demo | Published | 2026-11-27 10:18:28.9427773 | NULL | 126 |
| Hướng Dẫn EF Core LINQ Và N-Tier Architecture Trong .NET 8 | huong-dan-ef-core-linq-va-n-tier-architecture | Entity Framework Core Advanced | presenter_demo | Published | 2026-11-27 10:18:28.9427788 | NULL | 100 |

`Slug` dùng để tra cứu theo URL. `CategoryId` và `AuthorId` là các liên kết đến chuyên mục và tác giả. Bảng còn lưu tóm tắt, lượt xem, thời gian đọc và tags JSON. Phân bố trạng thái đọc trực tiếp là Draft **0**, Published **2**, Archived **0**. Cả hai bài có Markdown ngắn, phù hợp làm ví dụ minh họa.

### Sinh viên

| Tên | Ngành | GPA |
|---|---|---:|
| Nguyễn Văn An | Công nghệ thông tin | 3.8 |
| Trần Thị Bình | Khoa học máy tính | 3.9 |

`Students` là bảng thực hành độc lập. Schema không có `UserId` hay khóa ngoại tới `Users`.

### Phiên lớp học, refresh token và lịch sử schema

- `ClassroomSessions` có 0 dòng. Schema trong tệp lưu Host, mã phòng, tiêu đề, trạng thái, thời điểm bắt đầu và kết thúc. Source mới có API Sessions và schema bổ sung liên kết tới bài viết, trạng thái spotlight và block đang chọn.
- `RefreshTokens` có 0 dòng. Schema lưu ID tài khoản, hash token, thời hạn và cờ thu hồi. Không đọc giá trị token để lập báo cáo.
- `__EFMigrationsHistory` có đúng `20261110052016_InitialCreate` với EF Core `8.0.11`.

## 4. Tài khoản và vai trò

| Username | Email | Vai trò | Hoạt động | CreatedAt (UTC theo code) |
|---|---|---|---|---|
| admin_demo | [đã ẩn] | Host | Có | 2026-11-27 10:18:28.4673364 |
| user_demo | [đã ẩn] | Audience | Có | 2026-11-27 10:18:28.8696845 |
| presenter_demo | [đã ẩn] | Presenter | Có | 2026-11-27 10:18:28.7397654 |

`Role` xác định quyền API. `IsActive` phục vụ kiểm tra trạng thái tài khoản khi đăng nhập, còn `IsDeleted` điều khiển bộ lọc xóa mềm. Cả ba tài khoản có role hợp lệ và chưa bị xóa mềm.

## 5. Cây Topic → Aspect → Category → Article

- **Lập Trình .NET & ASP.NET Core** — 1 Aspect.
  - **Kiến Trúc Backend C#** — 2 Category.
    - **Clean Architecture & CQRS** — 1 bài: *Hướng Dẫn Thiết Kế Solution Chuẩn Clean Architecture Trong .NET 8*.
    - **Entity Framework Core Advanced** — 1 bài: *Hướng Dẫn EF Core LINQ Và N-Tier Architecture Trong .NET 8*.
- **Kiến Trúc Hệ Thống Phân Tán** — 1 Aspect.
  - **Cộng Tác Thời Gian Thực SignalR** — 1 Category.
    - **Presence Cursors & Classroom Hub** — 0 bài.

## 6. Seed data và đối chiếu với tệp

| Nhóm | Seeder hiện tại trên DB trống | SQLite đã đọc |
|---|---|---|
| Tài khoản | 3: `admin_demo` (Host), `presenter_demo` (Presenter), `user_demo` (Audience) | 3, khớp định danh và vai trò mẫu |
| Topic / Aspect / Category | 2 / 2 / 3 | 2 / 2 / 3, khớp cấu trúc và tên mẫu |
| Article | 6: 4 Published, 1 Draft, 1 Archived. Markdown nhiều đoạn, có ví dụ kỹ thuật và được tách thành block | 2, khớp ID và tiêu đề hai bài mẫu đầu nhưng nội dung trong tệp ngắn hơn bản seed hiện tại |
| Student | 2 | 2, khớp định danh, tên, ngành và GPA mẫu |
| ClassroomSession / SessionParticipant | 2 phiên và 2 bản ghi tham gia | 0 phiên, thiếu bảng tham gia |
| RefreshToken | Không seed | 0 |

Mọi bản ghi nghiệp vụ quan sát được đều khớp định danh hoặc cấu trúc của dữ liệu demo. Chưa thấy dữ liệu nghiệp vụ ngoài nhóm mẫu trong tệp. Giá trị khớp seed không chứng minh ai đã tạo hoặc từng sử dụng từng bản ghi.

Startup chạy migration rồi gọi `SeedInitialDataAsync` khi ở Development hoặc bật `EnableAutoMigration`. Seeder kiểm tra từng nhóm, kể cả dòng xóa mềm. Vì nhóm taxonomy kiểm tra xem Topics đã có dòng nào chưa, một DB cũ có chủ đề sẽ **không tự được thêm bốn bài seed còn thiếu** chỉ vì source đã cập nhật. Có thêm `SeedShowcaseDataAsync` cho một nhánh demo mở rộng. Không thấy startup gọi phương thức này.

**Rủi ro khi thử nâng cấp bản cũ:** seeder lớp học tham chiếu một bài SignalR thuộc bộ seed sáu bài, nhưng tệp hiện không chứa bài đó. Nếu nâng schema mà nhóm Topic bị bỏ qua, seeder lớp học có thể thất bại vì khóa ngoại khi tạo phiên. Đây là suy luận từ source và dữ liệu đọc được, chưa tái hiện. Startup có thể ghi log lỗi rồi tiếp tục chạy. [DatabaseSeeder.cs](src/Ecosystem.Infrastructure/Data/Seed/DatabaseSeeder.cs) · [Program.cs](src/Ecosystem.WebAPI/Program.cs)

## 7. Quan hệ và chất lượng dữ liệu

- `PRAGMA quick_check` trả `ok`. `PRAGMA foreign_key_check` trả 0 vi phạm. Hai bài đều nối được đến Category và User. Mọi Aspect và Category tìm được cha tương ứng.
- Không thấy dòng xóa mềm trong 8 bảng nghiệp vụ. Không thấy dòng thiếu các trường chính đã kiểm tra gồm tên/slug, nội dung bài, khóa liên kết, và dữ liệu chính của user, lớp học, token, sinh viên.
- Không phát hiện trùng khi chuẩn hóa khoảng trắng và chữ hoa/thường cho username, email, slug trong từng bảng và mã phòng. Tiêu chí này không đánh giá trùng về nội dung hay ý nghĩa.
- `UpdatedAt = NULL` ở hai bài là hợp lệ vì cột cho phép null.
- Schema cũ sai khác với model Phase 16. Thiếu bảng mới và các cột mới trên Articles/ClassroomSessions là khác biệt đã kiểm chứng. Tác động đến từng endpoint phụ thuộc bản build và DB server thực tế.

## 8. Đối chiếu với Swagger

Đã gọi GET `/health` tại cổng 5086, 7154, 58336 và 44390. Curl trả lỗi kết nối 7 và mã hiển thị `000`, nghĩa là không nhận phản hồi HTTP. Kiểm tra lại 5086 ngoài sandbox cũng cho kết quả tương tự. Không có số lượng thực tế từ API.

| API GET | Số liệu SQL từ tệp | Điều kiện có thể thay đổi kết quả trong source hiện tại | HTTP thực tế |
|---|---|---|---|
| `/api/v1/articles` | 2, đều Published | Phân trang, tìm kiếm, lọc theo cha/tác giả/trạng thái nếu có query. Không mặc định ép Published. So `data.items` với `data.totalCount` | Chưa đối chiếu |
| `/api/v1/topics` | 2 | Tìm kiếm/sắp xếp và bộ lọc xóa mềm | Chưa đối chiếu |
| `/api/v1/taxonomy/overview` | 2 Topic, 2 Aspect, 3 Category | Trả cây kèm số bài theo chuyên mục. Hai cấp dưới nằm trong dữ liệu lồng | Chưa đối chiếu |
| `/api/v1/users` | 3 | Phải có JWT vai trò Host. 401/403 là kết quả xác thực/phân quyền, không đồng nghĩa bảng trống | Chưa đối chiếu |
| `/api/v1/students` | 2 | Cần JWT. Query `name` có thể thu hẹp kết quả | Chưa đối chiếu |
| `/api/v1/sessions` | 0 | Truy vấn session theo model của bản đang chạy. Schema tệp hiện có cũ hơn model source | Chưa đối chiếu |

EF Core có global query filter cho `IsDeleted`. Khi truy vấn kèm quan hệ bắt buộc, cha/tác giả bị lọc cũng có thể làm dòng con biến mất. Các điều kiện đó giải thích khả năng chênh lệch nói chung. **Trong tệp này thực sự chỉ có hai bài, không có bài bị xóa mềm.** Nếu Swagger đang đọc tệp này với schema tương thích thì số lượng ít đã có lời giải thích ở mức dữ liệu gốc.

Để xác nhận kết nối đang dùng, gửi URL Swagger hoặc dòng `Now listening on:`, kèm **đường dẫn tuyệt đối của SQLite được cấu hình cho tiến trình đó**. Nếu dùng đường dẫn tương đối, gửi cả thư mục làm việc. Nếu dùng DB khác, gửi loại DB và tên DB hoặc vị trí bản sao chỉ đọc. Không cần gửi connection string có mật khẩu hoặc token. Có thể cung cấp số lượng từ Swagger với tài khoản Host bằng cách che thông tin định danh. Ưu tiên API danh sách vì đọc chi tiết Article có thể tăng lượt xem.

## 9. File upload

Cấu hình mặc định đặt file tại `src/Ecosystem.WebAPI/wwwroot/uploads` khi content root là project WebAPI. Trong checkout, `wwwroot` chỉ có `.gitkeep`. Không thấy thư mục/file upload trong project, nên số file tại vị trí mặc định là 0 và không có định dạng để thống kê. Thư mục runtime được override ngoài project chưa xác minh.

File được lưu trên ổ đĩa. Tệp SQLite không có bảng quản lý đính kèm hoặc khóa ngoại từ file sang Article. URL có thể nằm trong Markdown. Vì không thấy file tại nơi đã kiểm tra, không có file mồ côi trên ổ đĩa để phân loại ở vị trí đó. Không mở nội dung tệp đính kèm.

## 10. Đánh giá và đề xuất

Dữ liệu đủ để hiểu cấu trúc và thử các luồng đọc cơ bản nếu ứng dụng đang dùng schema tương thích. Số lượng hiện có còn ít để kiểm tra phân trang và ngoại lệ. Hai bảng đang trống và hai bảng chưa có khiến tệp này chưa đủ để kiểm tra lớp học, chi tiết block hoặc vòng đời token trên model mới.

Trên một DB thử nghiệm riêng, nên chuẩn bị khoảng **12–20 bài** rải ở nhiều chuyên mục, gồm Draft, Published và Archived, ít nhất 2 tác giả và một vài dòng xóa mềm để xác minh bộ lọc. Chuẩn bị **2–4 lớp** ở nhiều trạng thái với thành viên thuộc các vai trò khác nhau và **3–5 tệp vô hại** cho ca đính kèm. Dùng quy trình đăng nhập/làm mới/đăng xuất để tạo dữ liệu vòng đời token trong test. Trước khi thay đổi dữ liệu, xác nhận server đang đọc DB nào và quyết định cách nâng schema trên bản sao phát triển.

