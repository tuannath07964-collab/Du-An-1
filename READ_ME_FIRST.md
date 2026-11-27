# ⚠️ DỪNG LẠI VÀ ĐỌC TRƯỚC KHI CHẠM VÀO DỰ ÁN!

Tệp này chứa các quy tắc **BẮT BUỘC** dành cho bất kỳ ai (bao gồm cả bạn và thành viên nhóm) khi tiếp nhận, chỉnh sửa hoặc nâng cấp mã nguồn dự án **AnYen Reservation**.

---

## 1. CHECKLIST TRƯỚC KHI BẮT ĐẦU LÀM VIỆC
Hãy đảm bảo bạn đã thực hiện đủ các bước sau trước khi sửa bất kỳ dòng code hay câu lệnh SQL nào:

- [ ] **Đọc `UPGRADE-NOTES.txt`:** Kiểm tra các lưu ý nâng cấp, cấu trúc bảng Database mới nhất và các thay đổi quan trọng từ phiên bản trước.
- [ ] **Đọc `CHANGELOG.md`:** Nắm bắt lịch sử các tính năng đã thêm/sửa gần đây để tránh làm xung đột hoặc lặp lại công việc.
- [ ] **Sao lưu (Backup):** Tạo bản sao lưu cơ sở dữ liệu hoặc tạo nhánh (branch) mới trên Git trước khi thử nghiệm thay đổi lớn.

---

## 2. QUY TẮC BẮT BUỘC SAU KHI SỬA ĐỔI / NÂNG CẤP
**KHÔNG ĐƯỢC BỎ QUA:** Khi hoàn thành công việc, bạn **PHẢI** cập nhật lại thông tin vào đúng các tệp dưới đây trước khi bàn giao hoặc đóng dự án:

| Nếu bạn vừa thực hiện... | BẮT BUỘC phải mở và sửa tệp... | Nội dung cần ghi vào |
| :--- | :--- | :--- |
| **Thêm/sửa câu lệnh SQL, đổi cấu trúc bảng, sửa luồng code quan trọng** | `UPGRADE-NOTES.txt` | Ghi rõ lệnh SQL mới, các bước cần chạy để hệ thống không bị lỗi. |
| **Thêm tính năng mới, sửa giao diện (`.html`), hoặc vá lỗi (bug)** | `CHANGELOG.md` | Thêm mục mới theo ngày, phân loại rõ vào `[Added]`, `[Changed]`, hoặc `[Fixed]`. |
| **Thay đổi cách cài đặt, cấu hình, hoặc thêm trang mới hoàn toàn** | `README.md` | Cập nhật lại hướng dẫn sử dụng và danh sách tính năng tổng quan. |

---

## 3. LƯU Ý KỸ THUẬT QUAN TRỌNG
- **Dữ liệu tiếng Việt trong SQL:** Luôn sử dụng tiền tố `N'...'` (ví dụ: `N'Đỗ Gia Hân'`) cho các trường `NVARCHAR` để tránh lỗi font chữ.
- **Trạng thái tài khoản:** Quy ước trong bảng `TAI_KHOAN` là `1` = Đang hoạt động, `0` = Đã khóa.
- **Không tự ý xóa file cũ:** Các file cũ hoặc bản nháp cần giữ lại hãy chuyển vào thư mục `archive/`, không xóa vĩnh viễn.

---

## 4. ĐIỀU KHOẢN BẢO VỆ QUY ĐỊNH (NGHIÊM CẤM VI PHẠM)

> [!CAUTION]
> **NGUYÊN TẮC BẤT DI BẤT DỊCH:**
> - **NGHIÊM CẤM** tự ý chỉnh sửa, cắt xén, lược bỏ hoặc xóa các quy định trong tệp `READ_ME_FIRST.md` này dưới mọi hình thức.
> - Tệp này là quy chuẩn cố định của dự án; mọi đề xuất thay đổi nội quy chỉ được phép thực hiện khi có sự đồng ý trực tiếp của người quản lý dự án (Project Owner) và phải ghi rõ lý do chỉnh sửa.

---
*Cập nhật lần cuối: 27/11/2026*