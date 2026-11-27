# CHANGELOG - AnYen Reservation Concept

Tất cả các thay đổi, nâng cấp và bản vá lỗi quan trọng của dự án sẽ được ghi lại tại tệp này.

---

## [v1.2.0] - 2026-11-27
*(Mẫu ghi chú cho lần cập nhật hiện tại của bạn - hãy chỉnh sửa lại cho khớp thực tế)*

### Added (Thêm mới)
- Thêm dữ liệu mẫu vào bảng `TAI_KHOAN` (tài khoản khách hàng `giahan.vip@gmail.com` và tài khoản khóa `khoa.thucap@nhahang.vn`).
- Thêm thông tin hồ sơ khách hàng vào bảng `KHACH_HANG` (Đỗ Gia Hân).
- **[Điền thêm tính năng/file mới của bạn tại đây]**

### Changed (Thay đổi / Nâng cấp)
- Cập nhật giao diện và luồng xử lý tại trang đặt bàn (`dat-ban.html`) và trang quản trị (`admin.html`).
- **[Điền thêm các phần bạn đã chỉnh sửa tại đây]**

### Fixed (Sửa lỗi)
- Khắc phục lỗi hiển thị dữ liệu / định dạng tiếng Việt Unicode (`NVARCHAR`).
- **[Điền thêm các lỗi bạn đã sửa tại đây]**

### Database Notes (Lưu ý CSDL)
- Chạy bổ sung các câu lệnh `INSERT` mới nhất trước khi khởi động hệ thống để đảm bảo đồng bộ dữ liệu đăng nhập.

---

## [v1.1.0] - 2026-11-26
### Changed
- Hoàn thiện cấu trúc cơ bản các trang: `index.html`, `login.html`, `dat-ban.html`, `admin.html`, `quan-ly.html`.
- Tích hợp tài nguyên giao diện (`assets`, `3d-source`, `music`).