# An Yên — Kết quả rà soát ngày 02/12/2026

## 1. Mốc khôi phục và trạng thái ban đầu

Nhánh `fix/audit-and-sync`, HEAD `cbb3dd9`. Có 6 tệp đang sửa trước phiên này, không có tệp chưa theo dõi ngoài danh sách bỏ qua của Git. Bản vá nhị phân của toàn bộ chênh lệch ban đầu so với HEAD nằm tại `.git/anyen-before-review-20261202.patch`. Đã kiểm tra chiều ngược trên trạng thái ban đầu bằng `git apply --reverse --check`. Để đối chiếu hoặc khôi phục riêng, dùng bản sao sạch tại commit trên rồi áp dụng bản vá vào bản sao đó. Bản vá bảo toàn mã nguồn đang sửa, không chứa dữ liệu trình duyệt.

Trước khi sửa, 6 ca frontend và 1 ca HTTP với JDK 21 đạt. Hai ca hồi quy của phiên trước kiểm tra biên 119/120 phút qua giao thừa và nhận diện tài khoản dùng lại ID 6 sau reload. Giữ hai bản sửa này.

## 2. Nghiệp vụ

- Vai trò không nhận diện chỉ có quyền khách. Cổng quản trị chỉ mở cho hai nhóm quản lý và nhân viên. Danh sách đăng nhập mẫu nội bộ lọc theo nguồn gốc tài khoản. Chọn hội viên đã đăng ký trên trang login điền email và yêu cầu mật khẩu.
- Chỉnh số lượng món trực tiếp đòi hỏi quyền nhân sự. Đường gọi món tại bàn vẫn xác minh chủ đơn và trạng thái phục vụ. Form nâng cao kiểm tra cả hóa đơn nguồn lẫn đích khi sửa chi tiết. Chặn xóa chi tiết hóa đơn đã chốt. Gửi lặp trạng thái cuối giữ nguyên phương thức thanh toán và dữ liệu.
- Bộ kiểm thử chạy lại sau sửa đạt 9/9, gồm 8 ca frontend và 1 ca HTTP. Bao phủ voucher đổi điểm, giữ cho một đơn, trả lại khi hủy, dùng khi thanh toán, truy cập theo vai trò, lịch qua đêm và đường dẫn script. Ca HTTP gửi hai yêu cầu đặt cùng bàn đồng thời và xác minh chỉ một yêu cầu thành công.
- Giới hạn của bản demo vẫn còn: dữ liệu và thông tin đăng nhập frontend nằm trên máy khách. Nếu bộ nhớ trình duyệt đầy, saveDB hiện bắt lỗi mà không báo thất bại cho người dùng. Cần xử lý nhất quán việc hoàn tác và thông báo ở tất cả luồng ghi. Hai tab ghi đồng thời có thể ghi đè snapshot của nhau. Kiểm thử tranh chấp Java không chứng minh khả năng chống tranh chấp của localStorage.

## 3. Tái cấu trúc đã thực hiện

Tách nhóm định dạng và kiểm tra đầu vào ra `frontend/src/js/core/formatters.js`. Tách phần dựng dashboard ra `frontend/src/js/pages/admin/dashboard.js`. Giữ API công khai AnyenDB và các điểm vào HTML. Hai bộ xử lý đổi ngày/giờ và số khách dùng chung logic chọn bàn. Cập nhật bốn trang và môi trường kiểm thử. Edge headless mở được cả bốn trang qua file:// và mở dashboard từ tài khoản quản lý mẫu. Không ghi nhận ngoại lệ JavaScript chưa bắt trong luồng đó. Chưa nghiệm thu trực quan từng hiệu ứng hoặc phát thử âm thanh.

Ứng viên cần xem trước khi dọn: quan-ly.html là đường dẫn chuyển hướng, backend/pom.xml mô tả module Maven dù ca kiểm thử dùng javac. Cả hai có công dụng. Các phần nhạc, mô hình, CSS và tính năng ẩn vẫn thuộc phạm vi bảo toàn. Việc chuyển sang ES modules hoặc tổ chức lại toàn bộ cây thư mục cần quyết định kiến trúc riêng.

## 4. Phương án tích hợp chờ phê duyệt

Frontend dùng snapshot localStorage. Java có giao diện riêng, các route riêng và bản ghi Reservation với UUID, bàn, giờ đến, số khách, tên, điện thoại và cờ confirmed. Repository dùng LinkedHashMap trong RAM. Hai luồng không chia sẻ lịch trống. SQL mẫu khai báo đúng tên 11 bảng nhưng khác ERD chính thức.

| Bảng | Chênh lệch quan trọng trong SQL mẫu so với ERD |
|---|---|
| VAI_TRO | Thiếu ngay_tao và ngay_cap_nhat. |
| TAI_KHOAN | Dùng mat_khau thay cho mat_khau_ma_hoa, thiếu lan_dang_nhap_cuoi. |
| KHACH_HANG | Có dia_chi, thiếu diem_tich_luy. SQL bắt buộc tài khoản, trong khi web nhận đặt bàn vãng lai. |
| DANH_MUC | Có thêm mo_ta. |
| HOA_DON | Thiếu ngay_xac_nhan và ngay_thanh_toan. |
| CHI_TIET_HOA_DON | Có ghi_chu, thiếu ngay_tao. SQL tính thanh_tien bằng cột tính toán. ERD chỉ ghi kiểu decimal. |
| LICH_SU_HOA_DON | SQL tham chiếu NHAN_VIEN qua nhan_vien_id và có ghi_chu. ERD tham chiếu TAI_KHOAN qua nguoi_thuc_hien_id. |

SQL sinh từ trang login có ID tường minh và dùng mat_khau_ma_hoa, diem_tich_luy. Không dùng dữ liệu xuất này như một script nhập cho SQL mẫu. Kiểu string/decimal/datetime trong ERD chưa ấn định chiều dài, độ chính xác, mặc định hoặc mọi ràng buộc vật lý.

Đề xuất sau khi được duyệt:

1. Chốt ánh xạ 11 bảng theo ERD. Xác định cách bảo toàn mã phiếu tra cứu, thông tin người liên hệ riêng từng đơn, nguồn gốc tài khoản mẫu và ví voucher từng lượt. Hiện các dữ liệu này có ở frontend nhưng chưa có vị trí lưu tương ứng rõ ràng trên ERD. Không ghép chúng vào ghi_chu hoặc tự thêm bảng/cột.
2. Dùng Java làm đầu mối xử lý quyền, phiên đăng nhập, giá, điểm và vòng đời đơn. Frontend gọi API qua một lớp thay cho các thao tác trực tiếp lên store. Bổ sung hợp đồng cho tra cứu phiếu, gọi món, hủy, xác nhận và thanh toán. Xác minh danh tính ở máy chủ và băm mật khẩu khi tiếp nhận tài khoản.
3. Khi có thiết kế lưu trữ được duyệt, thay repository RAM bằng repository SQL Server. Trong một giao dịch, khóa theo bàn trước khi kiểm tra khoảng 120 phút và ghi đơn. Với thanh toán, ghi chi tiết, tiêu voucher, cộng điểm và ghi lịch sử cùng giao dịch, xử lý yêu cầu gửi lặp.
4. Chạy thử trên dữ liệu sao chép trong môi trường riêng. Đối chiếu ID, tổng tiền, số dư điểm và lịch sử. Kiểm thử song song, gửi lặp và rollback trước khi quyết định chuyển lưu lượng. Lập phương án quay lại bản tĩnh có dữ liệu gốc. Chỉ chuyển khi các chức năng hiện hữu có phương án tương thích đã được duyệt.

Trong phiên này không chạy SQL, di chuyển dữ liệu hoặc kết nối hai luồng đặt bàn.
