# An Yên Reservation — Theo dõi hai lỗi ngày 29/11/2026

**02/12/2026 · Đã sửa cả hai lỗi frontend.** Hai ca hồi quy trong `tests/check-reservations.cjs` kiểm tra sơ đồ và đơn đặt qua giao thừa, cùng danh sách hội viên, danh sách mẫu và nội dung xuất SQL sau khi tải lại. Nội dung dưới đây ghi nhận hiện trạng trước bản sửa. Trên bộ dữ liệu hiện tại, tài khoản 6 không có hồ sơ nhân viên liên kết.

Cập nhật ngày 29/11/2026. Đợt nghiệm thu 19 mục trước đã kết thúc. Hai trường hợp dưới đây đều tái hiện được hai lần trên dữ liệu mẫu độc lập. Hai kiểm thử hồi quy hiện có vẫn đạt.

## 1. Một bàn nhận hai đơn chồng giờ khi lượt ăn kéo dài qua nửa đêm

**Tái hiện.** Trong luồng tạo đơn nội bộ, đặt một bàn lúc 23:30, rồi đặt chính bàn đó lúc 00:15 ngày kế tiếp. Hệ thống chấp nhận cả hai đơn dù giờ bắt đầu chỉ cách nhau 45 phút.

**Kết quả cần đạt.** Với thời lượng giữ bàn 120 phút, đơn thứ hai phải bị từ chối. Bàn có thể nhận khách tiếp theo từ 01:30 nếu không có đơn nào khác.

**Vị trí cần xem.** Hàm `findTableConflict` trong `frontend/src/js/data/anyen-db.js` loại đơn khác ngày trước khi so sánh giờ. Form nội bộ ở `admin.html` cho phép nhập hai khung giờ này.

## 2. Hội viên mới bị xếp vào nhóm tài khoản mẫu khi dùng lại ID 6

**Tái hiện.** Trên dữ liệu thử, quản lý xóa hồ sơ nhân viên liên kết với tài khoản mẫu số 6 rồi xóa tài khoản đó. Đăng ký hội viên mới. Hệ thống cấp lại ID 6 và nhận nhầm hội viên này là tài khoản mẫu. Bộ lọc xuất SQL bỏ qua hội viên vừa tạo.

**Kết quả cần đạt.** Hội viên mới xuất hiện trong danh sách tài khoản đã đăng ký và bản xuất SQL. Danh sách đăng nhập mẫu chỉ chứa tài khoản mẫu thực sự.

**Vị trí cần xem.** `getNextId` cấp ID từ giá trị lớn nhất còn lại, còn `isSeedAccount` nhận diện bằng danh sách ID cố định trong `frontend/src/js/data/anyen-db.js`. Trang `login.html` dùng kết quả đó để lọc hội viên.
