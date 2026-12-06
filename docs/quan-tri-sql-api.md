# API quản trị/quầy trên SQL Server

Trang `admin.html` gọi backend Java 25 qua `frontend/src/js/data/staff-api.js`. Backend kiểm tra Bearer token cho mọi route `/api/staff/*`; chỉ vai trò `Quản lý` được xem hoặc thay đổi tài khoản nhân viên. Dữ liệu thực đơn, hóa đơn, khách hàng, voucher, điểm và nhân sự được đọc/ghi trong SQL Server, không dùng `AnyenDB` hoặc `localStorage`.

## Route

Các request ghi dùng `POST`, `Content-Type: application/json` và Bearer token. ID dưới đây là ID SQL.

| Method | Path | Quyền | Request body / kết quả |
|---|---|---|---|
| `GET` | `/api/staff/me` | Nhân viên | Hồ sơ phiên hiện tại; không trả hash mật khẩu hoặc token phiên |
| `GET` | `/api/staff/menu` | Nhân viên | `{ "categories": [{ "id", "name", "dishes": [{ "id", "name", "price", "image", "description", "available" }] }] }` |
| `GET` | `/api/staff/tables` | Nhân viên | Danh sách khu vực và bàn |
| `GET` | `/api/staff/orders` | Nhân viên | Danh sách hóa đơn |
| `GET` | `/api/staff/orders/{id}` | Nhân viên | Hóa đơn, chi tiết món, lịch sử và voucher khả dụng |
| `POST` | `/api/staff/orders/{id}/items` | Nhân viên | `{ "dishId": 1, "quantity": 2 }`; thêm món hoặc cộng số lượng |
| `POST` | `/api/staff/orders/{id}/items/{dishId}/quantity` | Nhân viên | `{ "quantity": 2 }`; đặt số lượng món |
| `POST` | `/api/staff/orders/{id}/items/{dishId}/remove` | Nhân viên | `{}`; xóa món |
| `POST` | `/api/staff/orders/{id}/status` | Nhân viên | `{ "status": "Đã xác nhận" }`; chỉ cho phép chuyển trạng thái hợp lệ |
| `POST` | `/api/staff/orders/{id}/voucher` | Nhân viên | `{ "walletVoucherId": "<UUID>" }`; gửi `null` để gỡ voucher |
| `POST` | `/api/staff/orders/{id}/pay` | Nhân viên | `{ "paymentMethod": "Tiền mặt" }`; trả hóa đơn và `pointsAwarded` |
| `GET` | `/api/staff/dashboard` | Nhân viên | Tổng hợp doanh thu, bàn, đơn và lịch sử |
| `GET` | `/api/staff/customers` | Nhân viên | Danh sách hội viên/khách để thao tác quầy |
| `GET` | `/api/staff/vouchers` | Nhân viên | Danh mục voucher còn hiệu lực |
| `POST` | `/api/staff/customers/{id}/exchange` | Nhân viên | `{ "voucherCode": "ANYEN10" }`; đổi điểm và cấp voucher vào ví |
| `GET` | `/api/staff/employees` | Quản lý | Danh sách nhân viên |
| `POST` | `/api/staff/employees` | Quản lý | `{ "name", "email", "password", "phone", "jobTitle", "role" }`; tạo nhân viên |
| `POST` | `/api/staff/employees/{id}` | Quản lý | `{ "name", "phone", "jobTitle", "role", "active", "password?" }`; cập nhật hồ sơ/quyền |
| `POST` | `/api/staff/logout` | Có token | Thu hồi phiên Bearer hiện tại |

Hóa đơn chỉ cho sửa món/voucher khi còn mở. Thanh toán khóa hóa đơn và ví voucher trong transaction; trạng thái chỉ chuyển từ `Chờ xác nhận` → `Đã xác nhận` → `Đang phục vụ` → `Đã thanh toán`, hoặc hủy theo quy tắc. Điểm thưởng là `max(10, floor(tổng thanh toán / 10.000))` khi tổng dương; hóa đơn 0 đồng nhận 0 điểm. Đổi voucher trừ điểm và tạo dòng ví trong cùng transaction.

## Lỗi HTTP

| Status | Ý nghĩa |
|---|---|
| `400` | Body, ID, số lượng, trạng thái hoặc dữ liệu không hợp lệ |
| `401` | Bearer token thiếu, hết hạn, bị thu hồi hoặc tài khoản bị khóa |
| `403` | Vai trò không được phép (ví dụ nhân viên gọi API quản lý nhân sự) |
| `404` | Không tìm thấy hóa đơn, món hoặc nhân viên |
| `409` | Xung đột nghiệp vụ, voucher đã dùng, trạng thái thay đổi hoặc tự khóa/hạ quyền |
| `503` | Backend không được cấu hình SQL Server |
| `500` | Lỗi lưu trữ; phản hồi không chứa chi tiết SQL |

## Import bản sao lưu trình duyệt

Đóng gói JAR trước, đảm bảo database đích đã chạy Flyway V1–V6 (khởi động backend SQL ít nhất một lần), cấu hình `ANYEN_DB_URL`, `ANYEN_DB_USER`, `ANYEN_DB_PASSWORD`, rồi chạy PowerShell:

```powershell
$env:ANYEN_IMPORT_PASSPHRASE = 'mật khẩu của tệp backup'
powershell -ExecutionPolicy Bypass -File tools/import-local-backup.ps1 `
  -BackupFile .\anyen-local-backup.json -Mode '--dry-run'
powershell -ExecutionPolicy Bypass -File tools/import-local-backup.ps1 `
  -BackupFile .\anyen-local-backup.json -Mode '--commit'
Remove-Item Env:ANYEN_IMPORT_PASSPHRASE
```

Không truyền mật khẩu vào tham số dòng lệnh hoặc commit vào repository; nếu không đặt biến môi trường, CLI hỏi mật khẩu trong terminal. `--dry-run` giải mã và kiểm tra snapshot, đối chiếu số lượng và phát hiện xung đột; không ghi bản ghi nghiệp vụ. ID identity được ánh xạ lại theo các quan hệ khi nạp, đồng thời các bản ghi danh mục/khu vực/bàn trùng tự nhiên được ghép với dữ liệu SQL hiện có. Email tài khoản, mã phiếu, ID ví voucher, sức chứa bàn không khớp hoặc voucher chưa có trong SQL sẽ chặn commit. `--commit` chỉ chạy khi preflight không có xung đột và ghi toàn bộ thực thể trong một transaction; lỗi khóa ngoại/schema/SQL rollback tất cả thay đổi. Hash PBKDF2 legacy được chuyển sang encoding mà backend xác minh được. Hãy sao lưu database trước khi commit; không chạy trên production khi chưa kiểm tra báo cáo dry-run.

## Kiểm thử SQL Server

`tests/sqlserver-persistence.cjs` chạy khi có `ANYEN_DB_URL`, `ANYEN_DB_USER`, `ANYEN_DB_PASSWORD`; nếu thiếu, Node test runner đánh dấu test là skipped. GitHub Actions khởi động SQL Server 2022 service, tạo database cô lập và đặt đủ biến môi trường để bài này chạy thật.
