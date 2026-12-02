---
description: Phân tích, đề xuất sắp xếp lại cấu trúc thư mục và phân tách file chuẩn kiến trúc
---

Hãy rà soát toàn bộ cấu trúc cây thư mục hiện tại của dự án (và nội dung các file chính) để đánh giá mức độ gọn gàng và khả năng mở rộng.

Thực hiện phân tích và đề xuất theo đúng 4 phần sau:

1. **Chẩn đoán sự lộn xộn hiện tại (Structure Smells):**
   - Chỉ ra các file đang bị "phình to" (God files) ôm đồm quá nhiều trách nhiệm khác nhau.
   - Các file đặt sai thư mục, đặt tên thiếu nhất quán (lẫn lộn camelCase, kebab-case, PascalCase...).
   - Các file rác, file tạm, file trùng lặp hoặc không còn được tham chiếu ở đâu.

2. **Đề xuất sơ đồ cây thư mục mới (Proposed Tree):**
   - Vẽ lại cấu trúc thư mục chuẩn (theo Feature-based hoặc Layered Architecture tùy thuộc vào tech stack của dự án).
   - Giải thích ngắn gọn vai trò của từng thư mục chính.

3. **Kế hoạch tách & di chuyển file (Migration Plan):**
   - Liệt kê cụ thể: File nào cần **tách nhỏ** thành các module/component con nào.
   - File nào cần **di chuyển** từ đường dẫn cũ sang đường dẫn mới.
   - File nào có thể **xóa bỏ** hoặc gộp chung.

4. **Cảnh báo rủi ro khi di chuyển (Import & Reference Check):**
   - Liệt kê các đường dẫn `import`, cấu hình build, hoặc route có nguy cơ bị gãy (broken links) nếu thực hiện di chuyển các file trên.
   - *Lưu ý: Chỉ dừng ở bước lên kế hoạch và hỏi xác nhận trước khi tự động di chuyển hoặc sửa hàng loạt file.*
