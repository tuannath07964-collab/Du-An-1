---
description: Kiểm tra tổng thể chuyên sâu (lỗi, code chắp vá, thừa/thiếu, bảo mật và hiệu năng)
---

Hãy thực hiện một cuộc kiểm tra tổng thể (Deep Code Audit) đối với file hiện tại (và các file liên quan trực tiếp nếu cần thiết để hiểu ngữ cảnh). 

Không khen ngợi chung chung, hãy đi thẳng vào vấn đề và phân tích kỹ lưỡng theo đúng 6 tiêu chí dưới đây:

1. **Lỗi & Sai sót (Bugs & Edge Cases):**
   - Lỗi cú pháp, lỗi runtime, hoặc sai lệch logic nghiệp vụ.
   - Các trường hợp biên (null, undefined, rỗng, dữ liệu lớn, mất kết nối) chưa được xử lý.

2. **Code chắp vá & Nợ kỹ thuật (Hacky Code & Tech Debt):**
   - Các đoạn xử lý tạm bợ, hardcode giá trị, lồng ghép điều kiện (if/else) quá sâu gây khó đọc.
   - Vi phạm nguyên tắc thiết kế (lặp code, một hàm làm quá nhiều việc, đặt tên biến/hàm tối nghĩa).

3. **Code thừa (Dead & Redundant Code):**
   - Biến, hàm, thư viện import không sử dụng.
   - Các đoạn logic trùng lặp hoặc điều kiện không bao giờ xảy ra.

4. **Thành phần còn thiếu (Missing Pieces):**
   - Thiếu kiểm tra dữ liệu đầu vào (validation), thiếu xử lý ngoại lệ (try/catch).
   - Thiếu các tính năng phụ trợ cần thiết để luồng chạy hoàn chỉnh.

5. **Bảo mật & Hiệu năng (Security & Performance):**
   - Rủi ro rò rỉ dữ liệu, lỗi bảo mật cơ bản (SQLi, XSS, lộ key/config).
   - Nút thắt cổ chai về hiệu năng (vòng lặp lồng nhau không cần thiết, rò rỉ bộ nhớ, truy vấn chậm).

6. **Đề xuất tái cấu trúc (Actionable Refactor):**
   - Tóm tắt các điểm cần sửa theo mức độ ưu tiên: **[Nghiêm trọng]** -> **[Cần cải thiện]** -> **[Tối ưu thêm]**.
   - Cung cấp đoạn code mẫu đã được viết lại sạch sẽ và tối ưu cho các phần tệ nhất.
