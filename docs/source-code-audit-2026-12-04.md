# Source Code Audit — 2026-12-04

## Baseline

- Môi trường: Windows, JDK 21.0.10, Microsoft Edge.
- Kết quả đầu: 32/32 test đạt.
- Phân loại:
  - 22 test logic và HTTP đạt.
  - 10 test smoke trình duyệt đạt.

## Kiến trúc thực tế

Hệ thống hiện gồm hai luồng nghiệp vụ tách biệt:

1. Frontend tĩnh dùng `frontend/src/js/data/anyen-db.js` và `localStorage`.
2. Backend thử nghiệm Java dùng RAM và các API trong `backend/src/main/java/vn/anyen/`.

Frontend và backend không dùng cùng repository, transaction hoặc nguồn dữ liệu. Điều này vi phạm mục tiêu SQL Server là nguồn dữ liệu nghiệp vụ duy nhất nhưng hiện đúng với trạng thái bản concept.

## Phân loại code

### Còn tích hợp

- Các trang `index.html`, `dat-ban.html`, `login.html`, `admin.html`.
- Module dữ liệu dưới `frontend/src/js/data/`.
- Module trang dưới `frontend/src/js/pages/`.
- Nhạc, IndexedDB và trình phát nhạc.
- Mô hình 3D, model-viewer và fallback file://.
- Backend Java đặt bàn, tra phiếu và xác nhận nhân viên.

### Module thử nghiệm hoặc chờ thay thế

- `backend/` lưu dữ liệu trong RAM.
- Giao diện riêng dưới `backend/src/main/resources/web/`.
- Khóa nhân viên dùng chung `ANYEN_STAFF_KEY`.
- `quan-ly.html` chỉ chuyển hướng sang `admin.html`.

### Dead code / tài nguyên lịch sử

- Tài nguyên HTML, báo cáo audit và ghi chú được giữ tại thư mục lịch sử không được xem là luồng runtime.
- `archive/checkpoints.tar.xz` là bản lưu lịch sử.
- `frontend/src/js/pages/admin/advanced.js` vẫn chứa công cụ migration/SQL cũ; đây là một phần giao diện quản trị đang được phân rút gọn trong CHANGELOG.

## Rủi ro P0

1. **Dữ liệu trình duyệt là nguồn nghiệp vụ duy nhất:** localStorage có thể mất, xung đột nhiều tab và không tạo transaction chéo entity.
2. **Authentication demo:** mật khẩu đã chuyển sang PBKDF2 phía frontend, nhưng vẫn không thay thế xác thực phía máy chủ.
3. **Backend staff key tĩnh:** không có tài khoản, phiên, RBAC hoặc audit người thao tác.
4. **Hai backend dữ liệu:** frontend và backend thử nghiệm không đồng bộ đặt bàn/hóa đơn/khách hàng.
5. **Migration chưa chuẩn hóa:** dữ liệu legacy được vá bằng ID mẫu trong `frontend/src/js/data/storage.js`.
6. **LocalStorage/schema không có contract DB:** 11 entity là snapshot JSON, không có migration hoặc foreign key thực thi.

## Tài liệu

### Còn áp dụng

- `README.md`
- `READ_ME_FIRST.md`
- `UPGRADE-NOTES.txt`
- `CHANGELOG.md`
- `docs/TASKS.md`
- `docs/ke-hoach-tai-cau-truc.md`

### Chuyển sang lưu trữ lịch sử

- `docs/audit-backend-and-summary.md`
- `docs/audit-core-db-ui-tests.md`
- `docs/audit-pages-and-media.md`

Ba báo cáo trên mô tả mã nguồn hoặc vị trí dòng trước khi tái cấu trúc; nên giữ vì bằng chứng lịch sử nhưng không coi là tài liệu kiến trúc hiện hành.

### Cần cập nhật sau triển khai

- `README.md`: khi backend SQL Server trở thành luồng chính.
- `UPGRADE-NOTES.txt`: khi có database migration hoặc thay đổi dữ liệu browser.
- `CHANGELOG.md`: sau mỗi thay đổi code theo quy định dự án.
- `docs/TASKS.md`: đánh dấu closure và thay thế các mục audit cũ.
