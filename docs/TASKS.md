# Tiến độ cải thiện An Yên

Mốc khởi đầu `7b9c37c`, nhánh `fix/audit-and-sync`. Mỗi dòng nguồn dẫn đến nhận xét, phạm vi và các trường hợp biên tương ứng. Các ví dụ code trong audit là đề xuất, cần kiểm chứng với mã thực tế.

Trạng thái: Chưa thực hiện · Đang thực hiện · Đã thực hiện nhưng chưa kiểm thử · Hoàn thành và đã kiểm thử · Cần người dùng phê duyệt.

| Mã | Ưu tiên | Phạm vi | Trạng thái |
|---|---|---|---|
| DB1 | P0 | Lỗi quota, storage cấm đọc/ghi, snapshot hỏng, session và tính nguyên tử đa tab | Hoàn thành và đã kiểm thử |
| DB2 | P0 | Mật khẩu thực, tài khoản mẫu, SQL xuất ra clipboard và console | Hoàn thành và đã kiểm thử |
| DB3 | P0 | Quyền thao tác hóa đơn, chủ phiếu, mã đặt bàn + số điện thoại, vai trò và phạm vi đọc | Hoàn thành và đã kiểm thử |
| DB4 | P1 | Sức chứa, ngày giờ, khung 120 phút, bàn qua đêm, trạng thái sơ đồ, đặt trùng | Hoàn thành và đã kiểm thử |
| DB5 | P1 | Số tiền, chỉnh đơn CRUD, điều kiện voucher, giữ/nhả và điểm thưởng | Hoàn thành và đã kiểm thử |
| DB6 | P2 | ID, migration seed, thời gian tạo, danh bạ và tính toàn vẹn FK | Hoàn thành và đã kiểm thử |
| UI1 | P1 | Khung giờ, chọn bàn, giỏ món ngừng phục vụ, hash, tìm phiếu, dữ liệu đa tab | Đang thực hiện |
| UI2 | P1 | Đăng nhập, redirect, đăng ký, clipboard fallback, double-submit | Đang thực hiện |
| UI3 | P2 | Modal, focus, Escape, toast, badge, icon, ảnh món và navbar | Đang thực hiện |
| UI4 | P2 | Dashboard, drawer, CRUD, trạng thái, escape, phân trang và tìm kiếm | Đang thực hiện |
| M1 | P1 | Parser ảnh bìa, giới hạn vùng đọc, MIME, thu hồi URL | Hoàn thành và đã kiểm thử |
| M2 | P2 | Canvas nghỉ, chuyển bài, kéo thả, autoplay, đồng bộ playlist | Đang thực hiện |
| M3 | P2 | 3D file://, đường dẫn gốc, thứ tự DOM và bộ nhớ | Hoàn thành và đã kiểm thử |
| J1 | P1 | HTTP Java, static GET/HEAD, headers, port, form, UUID, xử lý lỗi và JSON | Hoàn thành và đã kiểm thử |
| J2 | P1 | Service giờ/điện thoại, danh sách bàn, hiệu năng tra cứu repository | Hoàn thành và đã kiểm thử |
| QA | P1 | VM/browser storage, auth, vòng đời tiến trình Java, HTTP, ca biên và media | Hoàn thành và đã kiểm thử |
| REF | P2 | Tách module static, tổ chức CSS/JS, tránh trùng logic, tương thích API và file:// | Đang thực hiện |
| ARC | P0 | Tích hợp Java/SQL, thiết kế lưu trữ và xung đột ERD, xác thực máy chủ | Đang thực hiện |
| DEL | P3 | Xóa tài nguyên, tính năng hoặc đổi chính sách sản phẩm | Cần người dùng phê duyệt |

Các nhóm có nhiều phát hiện chỉ được đánh dấu hoàn thành khi đã có kiểm tra cho phạm vi ghi ở dòng tương ứng. Bảng bằng chứng ở cuối mô tả các phần đã thử trong mỗi nhóm.

## Phụ thuộc và rủi ro

DB1–DB6 trước các luồng giao diện ghi dữ liệu. Các sửa Java và media độc lập. Tách script sau kiểm thử hành vi và kiểm tra thứ tự tải. SQL, chính sách retention, giao diện mới và xóa chức năng cần phê duyệt. Giữ các bản sửa ca giao thừa, ID 6, RBAC và hóa đơn chốt đã kiểm thử ở mốc đầu.

| Nhóm | Rủi ro khi sửa | Phụ thuộc cần kiểm tra |
|---|---|---|
| DB1–DB3 | Cao, có thể mất dữ liệu hoặc cấp quyền nhầm | Snapshot hiện có, phiên cũ, 3 nhóm vai trò và tài khoản vãng lai |
| DB4–DB6 | Cao, ảnh hưởng trùng bàn, điểm, thanh toán và lịch sử | DB1–DB3, ranh giới 120 phút, chuyển ngày và tải lại dữ liệu |
| UI1–UI4 | Trung bình, có thể sai phiếu hoặc tính lại món sai | DB1–DB6, sự kiện giữa các tab và xác thực lại khi ghi |
| M1–M3 | Trung bình, lỗi bộ nhớ, giải mã hoặc mất trải nghiệm mở trực tiếp | Tệp gốc, IndexedDB, WebGL và quy tắc autoplay |
| J1–J2 | Trung bình trong prototype, cao nếu triển khai dùng chung | JDK 21, Maven, loopback, tài khoản/session SQL |
| REF, QA | Trung bình, thay đường dẫn có thể làm hỏng cả trang | Thứ tự script và CSS, kiểm thử trên file và HTTP |
| ARC, DEL | Cao, đổi dữ liệu hoặc loại bỏ chức năng | Quyết định của chủ dự án và bản khôi phục |

## Đối chiếu theo nguồn

### audit-core-db-ui-tests

- [`frontend/src/js/data/anyen-db.js`](archive/audit-core-db-ui-tests.md#L16)
- [Vượt rào khóa hóa đơn đã chốt khi truyền cùng trạng thái](archive/audit-core-db-ui-tests.md#L17)
- [Lệch trạng thái Voucher & Điểm thưởng khi sửa món hoặc đơn 0đ](archive/audit-core-db-ui-tests.md#L18)
- [Mất kiểm tra trùng lịch qua nửa đêm & sai lệch `today` ở trạng thái bàn](archive/audit-core-db-ui-tests.md#L22)
- [Lỗi logic trong `createReservation`](archive/audit-core-db-ui-tests.md#L25)
- [Lỗi runtime tiềm ẩn trên môi trường thực tế & dữ liệu biên](archive/audit-core-db-ui-tests.md#L29)
- [Sai lệch phân quyền mặc định (`getRoleGroup`, `L701-L707`)](archive/audit-core-db-ui-tests.md#L34)
- [`frontend/src/js/ui/anyen-ui.js`](archive/audit-core-db-ui-tests.md#L36)
- [Phụ thuộc ngầm `AnyenDB` không kiểm tra](archive/audit-core-db-ui-tests.md#L37)
- [Trạng thái màu nhập nhằng trên UI](archive/audit-core-db-ui-tests.md#L38)
- [Lỗi biên trong `openConfirmDialog`](archive/audit-core-db-ui-tests.md#L39)
- [Không đồng bộ theme sáng trên viền Toast](archive/audit-core-db-ui-tests.md#L42)
- [`tests/check-reservations.cjs`](archive/audit-core-db-ui-tests.md#L44)
- [Kiểm tra trên instance bộ nhớ cũ sau khi reload](archive/audit-core-db-ui-tests.md#L45)
- [Giả lập Web Storage & Browser Context chưa sát thực tế](archive/audit-core-db-ui-tests.md#L46)
- [Bypass luồng đăng nhập & phụ thuộc vị trí mảng cứng](archive/audit-core-db-ui-tests.md#L49)
- [`frontend/src/js/data/anyen-db.js`](archive/audit-core-db-ui-tests.md#L55)
- [Vá schema ngầm & lệch pha với `ENTITIES`](archive/audit-core-db-ui-tests.md#L56)
- [Migration vá cứng theo ID seed](archive/audit-core-db-ui-tests.md#L57)
- [Hàm "ôm đồm" (God functions) & phá vỡ đóng gói tầng dữ liệu](archive/audit-core-db-ui-tests.md#L58)
- [Phong cách và hợp đồng trả về thiếu nhất quán](archive/audit-core-db-ui-tests.md#L61)
- [`frontend/src/js/ui/anyen-ui.js`](archive/audit-core-db-ui-tests.md#L63)
- [Thao tác chuỗi SVG cứng](archive/audit-core-db-ui-tests.md#L64)
- [Phân loại icon món ăn dựa vào chuỗi tiếng Việt](archive/audit-core-db-ui-tests.md#L65)
- [Lặp markup thanh điều hướng](archive/audit-core-db-ui-tests.md#L66)
- [Gắn sự kiện thủ công & phụ thuộc chặt class dark-theme](archive/audit-core-db-ui-tests.md#L67)
- [`tests/check-reservations.cjs`](archive/audit-core-db-ui-tests.md#L69)
- [Gom quá nhiều trách nhiệm vào 4 test case lớn](archive/audit-core-db-ui-tests.md#L70)
- [Code nối sau chắp vá](archive/audit-core-db-ui-tests.md#L71)
- [`frontend/src/js/data/anyen-db.js`](archive/audit-core-db-ui-tests.md#L77)
- [Tham số & biến không sử dụng](archive/audit-core-db-ui-tests.md#L78)
- [Nhánh điều kiện chết & thao tác lặp thừa](archive/audit-core-db-ui-tests.md#L82)
- [Export chưa có caller ngoài trong toàn bộ frontend đã kiểm tra](archive/audit-core-db-ui-tests.md#L86)
- [`frontend/src/js/ui/anyen-ui.js`](archive/audit-core-db-ui-tests.md#L88)
- [/19 icon trong `ICONS` không được sử dụng ở bất kỳ trang/module frontend nào đã kiểm tra](archive/audit-core-db-ui-tests.md#L89)
- [Hàm bọc trùng lặp](archive/audit-core-db-ui-tests.md#L90)
- [`tests/check-reservations.cjs`](archive/audit-core-db-ui-tests.md#L92)
- [Context thừa trong VM](archive/audit-core-db-ui-tests.md#L93)
- [Assertion trùng lặp trên 2 instance lệch nhau](archive/audit-core-db-ui-tests.md#L94)
- [`frontend/src/js/data/anyen-db.js`](archive/audit-core-db-ui-tests.md#L100)
- [Thiếu `try/catch` cho `localStorage` ở nhóm hàm Session Auth](archive/audit-core-db-ui-tests.md#L101)
- [Nuốt lỗi `saveDB()` im lặng](archive/audit-core-db-ui-tests.md#L102)
- [Thiếu kiểm tra đầu vào & tính năng nghiệp vụ thiết yếu](archive/audit-core-db-ui-tests.md#L103)
- [`frontend/src/js/ui/anyen-ui.js`](archive/audit-core-db-ui-tests.md#L110)
- [Thiếu Accessibility (a11y) và điều khiển bàn phím](archive/audit-core-db-ui-tests.md#L111)
- [Thiếu phòng vệ đầu vào & cơ chế kiểm soát hiển thị](archive/audit-core-db-ui-tests.md#L114)
- [`tests/check-reservations.cjs`](archive/audit-core-db-ui-tests.md#L116)
- [Thiếu kiểm thử cho các luồng quan trọng nhất của hệ thống](archive/audit-core-db-ui-tests.md#L117)
- [Bảo mật (Security)](archive/audit-core-db-ui-tests.md#L128)
- [Nghiêm trọng Lưu và đối chiếu mật khẩu dạng plain-text (`anyen-db.js` `L756`, `L816`)](archive/audit-core-db-ui-tests.md#L129)
- [Nghiêm trọng Lỗ hổng leo thang đặc quyền ở `getRoleGroup` (`anyen-db.js` `L706`) & Bypass RBAC](archive/audit-core-db-ui-tests.md#L130)
- [Cần cải thiện IDOR khi hủy đơn / gọi món tại bàn chỉ xác thực bằng SĐT (`anyen-db.js` `L1097-L1104`, `L1557-L1578`)](archive/audit-core-db-ui-tests.md#L134)
- [Cần cải thiện `renderDishVisual` cho phép mọi `data:` URL (`anyen-ui.js` `L95`)](archive/audit-core-db-ui-tests.md#L135)
- [Tối ưu thêm `tests/check-reservations.cjs`](archive/audit-core-db-ui-tests.md#L136)
- [Hiệu năng (Performance)](archive/audit-core-db-ui-tests.md#L138)
- [Truy vấn tuyến tính lặp lồng nhau `O(B * I)` trong `anyen-db.js`](archive/audit-core-db-ui-tests.md#L139)
- [Ghi `localStorage` dư thừa](archive/audit-core-db-ui-tests.md#L140)
- [Render DOM & biên dịch lại VM](archive/audit-core-db-ui-tests.md#L141)
- [Thứ tự ưu tiên sửa lỗi](archive/audit-core-db-ui-tests.md#L147)
- [Code mẫu đề xuất tái cấu trúc](archive/audit-core-db-ui-tests.md#L168)

### audit-pages-and-media

- [Đối chiếu chéo](archive/audit-pages-and-media.md#L5)
- [`frontend/src/js/pages/admin.js` & `admin.html`](archive/audit-pages-and-media.md#L17)
- [Vượt rào khóa hóa đơn đã thanh toán / đã hủy ngay trong `handleEntityFormSubmit` (`admin.js` `L1652-L1702`)](archive/audit-pages-and-media.md#L18)
- [Sửa `HOA_DON` đã chốt](archive/audit-pages-and-media.md#L19)
- [Sai lệch tính điểm thưởng khi đổi sang `'Đã thanh toán'` qua Form CRUD](archive/audit-pages-and-media.md#L20)
- [Sửa/xóa gián tiếp `CHI_TIET_HOA_DON` của hóa đơn đã chốt](archive/audit-pages-and-media.md#L21)
- [Lệch pha giữa Sơ đồ Bàn (`admin.js` `L274-L298`) và Tầng dữ liệu (`anyen-db.js` `L1046-L1067`)](archive/audit-pages-and-media.md#L22)
- [Progress Stepper thiếu bước `'Đã xác nhận'` (`admin.js` `L553`, `L609-L619`)](archive/audit-pages-and-media.md#L24)
- [Đứt gãy tính năng quản lý Voucher giữa CRUD và Drawer (`admin.js` `L597-L767`, `L1680-L1683`)](archive/audit-pages-and-media.md#L26)
- [Lỗi đồng bộ & kiểm tra dữ liệu khi tạo/sửa](archive/audit-pages-and-media.md#L28)
- [`frontend/src/js/pages/booking.js` & `dat-ban.html`](archive/audit-pages-and-media.md#L36)
- [Lỗi nghiêm trọng ở luồng "Tra cứu lịch hẹn bằng số điện thoại" (`booking.js` `L606-L611`, `L635-L640`, `L694-L698`)](archive/audit-pages-and-media.md#L37)
- [Lỗi chọn bàn nhỏ hơn số khách & giỏ món bị tạm ngưng](archive/audit-pages-and-media.md#L40)
- [Lỗi xung đột ngày giờ hôm nay & hash route (`dat-ban.html` `L71-L84`, `booking.js` `L719-L735`, `L746`)](archive/audit-pages-and-media.md#L43)
- [`frontend/src/js/pages/login.js`](archive/audit-pages-and-media.md#L49)
- [Bỏ qua tham số `?next=` đối với Khách hàng (`login.js` `L1-L9`)](archive/audit-pages-and-media.md#L50)
- [Lỗi ở `copyRegisteredSql` (`login.js` `L131-L153`)](archive/audit-pages-and-media.md#L51)
- [Sai lệch ràng buộc SĐT giữa HTML và JS](archive/audit-pages-and-media.md#L53)
- [Thiếu đồng bộ đa tab](archive/audit-pages-and-media.md#L54)
- [`frontend/src/js/media/anyen-music.js`](archive/audit-pages-and-media.md#L56)
- [Kéo thả file nhạc khi trình phát đang thu gọn](archive/audit-pages-and-media.md#L57)
- [Lỗi cướp sự kiện click toàn trang sau `NotAllowedError`](archive/audit-pages-and-media.md#L58)
- [Rò rỉ `blob:` URL của ảnh bìa](archive/audit-pages-and-media.md#L59)
- [Lỗi kiểm tra biên trong Binary Tag Parsers](archive/audit-pages-and-media.md#L60)
- [Lỗi logic `prev()`, `next(true)` và lưu trạng thái theo index](archive/audit-pages-and-media.md#L64)
- [Lỗi kích thước Canvas khi container đang ẩn/hẹp](archive/audit-pages-and-media.md#L68)
- [`frontend/src/js/media/anyen-models.js`](archive/audit-pages-and-media.md#L70)
- [Không xử lý lỗi khi load `file-preview.js` trên `file://`](archive/audit-pages-and-media.md#L71)
- [Gán `src = undefined` nếu thiếu key trong `AnyenFileModels`](archive/audit-pages-and-media.md#L72)
- [Phụ thuộc vị trí đặt script](archive/audit-pages-and-media.md#L73)
- [`admin.js`, `booking.js`, `login.js`](archive/audit-pages-and-media.md#L79)
- [Phá vỡ đóng gói tầng dữ liệu ở `admin.js`](archive/audit-pages-and-media.md#L80)
- [Dựng HTML bằng nối chuỗi & inline `onclick="..."` tràn lan (`admin.js`, `booking.js`, `login.js`)](archive/audit-pages-and-media.md#L81)
- [Trùng lặp code (DRY violations)](archive/audit-pages-and-media.md#L82)
- [Trộn lẫn thuật ngữ kỹ thuật vào giao diện công khai (`login.js` `L131-L153`, `login.html` `L164-L168`)](archive/audit-pages-and-media.md#L86)
- [Hardcode cấu hình giao diện & CSS trong `admin.js`](archive/audit-pages-and-media.md#L87)
- [`anyen-music.js` & `anyen-models.js`](archive/audit-pages-and-media.md#L89)
- [File `anyen-music.js` quá lớn (1651 dòng) gộp đa trách nhiệm](archive/audit-pages-and-media.md#L90)
- [Biến tối nghĩa kiểu code-golf (`anyen-music.js`)](archive/audit-pages-and-media.md#L91)
- [Hardcode bài fallback trùng lặp (`anyen-music.js` `L1584-L1593`)](archive/audit-pages-and-media.md#L92)
- [Bundle 3.27MB base64 cho `file://` (`anyen-models.js` + `assets/models/file-preview.js`)](archive/audit-pages-and-media.md#L93)
- [`admin.js` & `admin.html`](archive/audit-pages-and-media.md#L99)
- [Biến lấy dữ liệu thừa không sử dụng](archive/audit-pages-and-media.md#L100)
- [Ghi `localStorage` trùng lặp (`admin.js` `L1732-L1748`)](archive/audit-pages-and-media.md#L103)
- [Nhánh điều kiện không thể đạt từ UI](archive/audit-pages-and-media.md#L104)
- [`booking.js` & `dat-ban.html`](archive/audit-pages-and-media.md#L107)
- [Hàm trùng lặp 100%](archive/audit-pages-and-media.md#L108)
- [Nhánh thông báo voucher không đạt ngưỡng gần như chết](archive/audit-pages-and-media.md#L109)
- [Tham số thừa ở `AnyenDB.pickAvailableTable(slot.guests, null, ...)`](archive/audit-pages-and-media.md#L110)
- [`login.js`](archive/audit-pages-and-media.md#L112)
- [`anyen-music.js` & `anyen-models.js`](archive/audit-pages-and-media.md#L115)
- [Hằng số, tham số và phương thức chết trong `MusCore` (`anyen-music.js`)](archive/audit-pages-and-media.md#L116)
- [Dọn ripple dư thừa](archive/audit-pages-and-media.md#L121)
- [`admin.js` & `admin.html`](archive/audit-pages-and-media.md#L127)
- [`booking.js` & `dat-ban.html`](archive/audit-pages-and-media.md#L133)
- [`login.js`](archive/audit-pages-and-media.md#L139)
- [`anyen-music.js` & `anyen-models.js`](archive/audit-pages-and-media.md#L143)
- [`anyen-music.js`](archive/audit-pages-and-media.md#L144)
- [`anyen-models.js`](archive/audit-pages-and-media.md#L145)
- [Bảo mật (Security)](archive/audit-pages-and-media.md#L151)
- [Nghiêm trọng Lộ mật khẩu & dữ liệu nhạy cảm trên DOM / Clipboard / Console (`admin.js` `L99-L100`, `login.js` `L131-L160`, `login.html`](archive/audit-pages-and-media.md#L152)
- [Nghiêm trọng Bỏ qua khóa hóa đơn đã chốt & RBAC từ Form CRUD (`admin.js` `L1652-L1702`)](archive/audit-pages-and-media.md#L155)
- [Cần cải thiện Lỗi thoát HTML chưa đồng nhất (`admin.js` `L1304`, `booking.js`)](archive/audit-pages-and-media.md#L156)
- [Cần cải thiện `parseFLAC` trong `anyen-music.js`](archive/audit-pages-and-media.md#L157)
- [Cần cải thiện Xác thực khách tại bàn không cần `ma_dat_ban` (`booking.js` `L172-L249`)](archive/audit-pages-and-media.md#L158)
- [Hiệu năng (Performance)](archive/audit-pages-and-media.md#L160)
- [Nghiêm trọng Vòng lặp `requestAnimationFrame` chạy mãi mãi & tính toán metaball per-pixel trên CPU (`anyen-music.js` `L230-L316`, `L153](archive/audit-pages-and-media.md#L161)
- [Cần cải thiện Nạp & giữ nguyên 3.27 MB base64 trên RAM (`anyen-models.js` + `assets/models/file-preview.js`)](archive/audit-pages-and-media.md#L164)
- [Cần cải thiện Truy vấn lặp `O(N * M)` & Re-render toàn bộ DOM khi gõ tìm kiếm / chọn món (`admin.js`, `booking.js`, `anyen-music.js`)](archive/audit-pages-and-media.md#L165)
- [Thứ tự ưu tiên sửa lỗi](archive/audit-pages-and-media.md#L173)
- [Khóa tuyệt đối `HOA_DON` & `CHI_TIET_HOA_DON` đã chốt trong `admin.js`](archive/audit-pages-and-media.md#L176)
- [Sửa luồng tra cứu lịch hẹn không đăng nhập ở `booking.js`](archive/audit-pages-and-media.md#L177)
- [Gỡ bỏ công cụ xuất SQL & lộ mật khẩu trên `login.js` / `login.html`](archive/audit-pages-and-media.md#L178)
- [Dừng `requestAnimationFrame` khi rảnh & kiểm tra MIME ảnh ở `anyen-music.js`](archive/audit-pages-and-media.md#L179)
- [Đồng bộ Drawer & Sơ đồ bàn (`admin.js`)](archive/audit-pages-and-media.md#L182)
- [Hoàn thiện kiểm tra ngày giờ, sức chứa & giỏ món ở `booking.js` / `dat-ban.html`](archive/audit-pages-and-media.md#L183)
- [Sửa lỗi `blob:` leak & kéo thả dock ở `anyen-music.js`](archive/audit-pages-and-media.md#L184)
- [Thêm `script.onerror` & giải phóng RAM ở `anyen-models.js`](archive/audit-pages-and-media.md#L185)
- [Dọn code thừa & tối ưu DOM (`admin.js`, `booking.js`, `anyen-music.js`)](archive/audit-pages-and-media.md#L188)
- [Tách module `anyen-music.js`](archive/audit-pages-and-media.md#L189)
- [Chuẩn hóa đóng modal bằng `Escape` / click backdrop](archive/audit-pages-and-media.md#L190)
- [Code mẫu đề xuất tái cấu trúc cho các phần tệ nhất](archive/audit-pages-and-media.md#L194)

### audit-backend-and-summary

- [Lỗi & Sai sót (Bugs & Edge Cases)](archive/audit-backend-and-summary.md#L22)
- [Thiếu kiểm tra `null` khi đọc tài nguyên tĩnh](archive/audit-backend-and-summary.md#L25)
- [Thiếu xử lý `args0` không hợp lệ & phương thức `HEAD`](archive/audit-backend-and-summary.md#L26)
- [Regex UUID ở route `GET /api/receipts/...` và `POST /api/staff/confirm/...` chưa chuẩn](archive/audit-backend-and-summary.md#L29)
- [Phân tích body `fields()` bỏ sót trường hợp biên](archive/audit-backend-and-summary.md#L32)
- [Thiếu kiểm tra CSRF header cho các HTTP method ghi khác `POST` & thiếu catch lỗi không lường trước](archive/audit-backend-and-summary.md#L35)
- [Xác nhận được cả đơn đã trôi qua quá khứ](archive/audit-backend-and-summary.md#L37)
- [Không tương thích định dạng giờ `HH:mm:ss`](archive/audit-backend-and-summary.md#L40)
- [Chuẩn hóa SĐT vẫn chấp nhận số không thực tế & kén ký tự trắng](archive/audit-backend-and-summary.md#L41)
- [Tách rời hoàn toàn với hệ thống 11 bảng & quy tắc kinh doanh của `AnyenDB`](archive/audit-backend-and-summary.md#L44)
- [Mất toàn bộ dữ liệu khi restart & nguy cơ phình bộ nhớ (`ReservationRepository.java` `L8`, `L11-L19`)](archive/audit-backend-and-summary.md#L48)
- [Mô hình `Reservation` chỉ có `boolean confirmed` (`Reservation.java` `L7-L10`)](archive/audit-backend-and-summary.md#L49)
- [Xuất JSON lỗi với `NaN` / `Infinity` & NPE khi Map key `null`](archive/audit-backend-and-summary.md#L52)
- [Không kiểm tra điều kiện an toàn cho vòng đời tiến trình con](archive/audit-backend-and-summary.md#L58)
- [Bỏ sót kiểm tra nhiều nhánh & mã lỗi quan trọng](archive/audit-backend-and-summary.md#L61)
- [Code chắp vá & Nợ kỹ thuật (Hacky Code & Tech Debt)](archive/audit-backend-and-summary.md#L65)
- [`Server.java`](archive/audit-backend-and-summary.md#L67)
- [`ReservationController.java`](archive/audit-backend-and-summary.md#L68)
- [`ReservationService.java`](archive/audit-backend-and-summary.md#L69)
- [`Json.java`](archive/audit-backend-and-summary.md#L70)
- [`tests/backend-reservations.cjs`](archive/audit-backend-and-summary.md#L71)
- [Code thừa (Dead & Redundant Code)](archive/audit-backend-and-summary.md#L75)
- [`tests/backend-reservations.cjs`](archive/audit-backend-and-summary.md#L77)
- [`backend/pom.xml`](archive/audit-backend-and-summary.md#L78)
- [`ReservationController.java`](archive/audit-backend-and-summary.md#L79)
- [Thành phần còn thiếu (Missing Pieces)](archive/audit-backend-and-summary.md#L83)
- [Chức năng nghiệp vụ cốt lõi bị thiếu trên Backend Java](archive/audit-backend-and-summary.md#L85)
- [Kiểm thử còn thiếu trong `tests/backend-reservations.cjs`](archive/audit-backend-and-summary.md#L90)
- [Bảo mật & Hiệu năng (Security & Performance)](archive/audit-backend-and-summary.md#L95)
- [Cần cải thiện `Server.java`](archive/audit-backend-and-summary.md#L98)
- [Cần cải thiện Lộ toàn bộ SĐT khách hàng ở API nhân viên & không có cơ chế hủy/thu hồi `X-Staff-Key`](archive/audit-backend-and-summary.md#L99)
- [Tối ưu thêm Kiểm tra chống XSS ở `backend/src/main/resources/web/`](archive/audit-backend-and-summary.md#L100)
- [Cần cải thiện Khóa đồng bộ thô (`synchronized`) & quét tuyến tính `O(N)` trong `ReservationRepository`](archive/audit-backend-and-summary.md#L103)
- [Tối ưu thêm `Server.java`](archive/audit-backend-and-summary.md#L104)
- [Đề xuất tái cấu trúc cho Backend & `backend-reservations.cjs`](archive/audit-backend-and-summary.md#L108)

### ke-hoach-tai-cau-truc

- [Các file "phình to" (God files) ôm đồm quá nhiều trách nhiệm](ke-hoach-tai-cau-truc.md#L15)
- [Đặt sai vị trí, cấu hình lệch & đặt tên thiếu nhất quán](ke-hoach-tai-cau-truc.md#L26)
- [Hai UI trùng đường dẫn logic giữa static frontend và Java backend](ke-hoach-tai-cau-truc.md#L28)
- [Phân cấp thư mục `frontend/src/js/pages/` không đồng đều](ke-hoach-tai-cau-truc.md#L29)
- [Đặt tên lẫn lộn quy ước & ngôn ngữ](ke-hoach-tai-cau-truc.md#L30)
- [Tệp nhạc chứa khoảng trắng & viết hoa](ke-hoach-tai-cau-truc.md#L35)
- [Cấu hình IDE chưa khớp cấu trúc đa module](ke-hoach-tai-cau-truc.md#L36)
- [File rác, file tạm, trùng lặp & code không còn tham chiếu](ke-hoach-tai-cau-truc.md#L38)
- [File biên dịch/IDE cục bộ](ke-hoach-tai-cau-truc.md#L40)
- [Thư mục rỗng](ke-hoach-tai-cau-truc.md#L41)
- [Cấu hình build bị bỏ ngỏ](ke-hoach-tai-cau-truc.md#L42)
- [Chuyển hướng cũ & ghi chú lạc hậu](ke-hoach-tai-cau-truc.md#L43)
- [Code chết & CSS chồng đè](ke-hoach-tai-cau-truc.md#L44)
- [Logic trùng lặp](ke-hoach-tai-cau-truc.md#L48)
- [Trạng thái Git chưa chốt](ke-hoach-tai-cau-truc.md#L51)
- [Vai trò các thư mục chính](ke-hoach-tai-cau-truc.md#L156)
- [`frontend/src/styles/`](ke-hoach-tai-cau-truc.md#L157)
- [`frontend/src/js/core/`](ke-hoach-tai-cau-truc.md#L158)
- [`frontend/src/js/data/`](ke-hoach-tai-cau-truc.md#L159)
- [`frontend/src/js/ui/` & `frontend/src/js/features/`](ke-hoach-tai-cau-truc.md#L160)
- [`frontend/src/js/pages/`](ke-hoach-tai-cau-truc.md#L161)
- [`backend/`](ke-hoach-tai-cau-truc.md#L162)
- [File cần tách nhỏ](ke-hoach-tai-cau-truc.md#L168)
- [`frontend/src/js/pages/admin.js` (1.792 dòng)](ke-hoach-tai-cau-truc.md#L169)
- [`frontend/src/js/data/anyen-db.js` (1.759 dòng)](ke-hoach-tai-cau-truc.md#L171)
- [`frontend/src/js/media/anyen-music.js` (1.651 dòng)](ke-hoach-tai-cau-truc.md#L172)
- [`frontend/src/js/pages/booking.js` (787 dòng)](ke-hoach-tai-cau-truc.md#L174)
- [`frontend/src/js/ui/anyen-ui.js` (285 dòng)](ke-hoach-tai-cau-truc.md#L176)
- [`frontend/src/css/home.css` & `frontend/src/css/daylight.css`](ke-hoach-tai-cau-truc.md#L177)
- [File cần di chuyển / đổi tên chuẩn hóa](ke-hoach-tai-cau-truc.md#L179)
- [File có thể xóa bỏ, gộp chung hoặc dọn dẹp](ke-hoach-tai-cau-truc.md#L189)
- [Xóa khỏi đĩa / dọn cache](ke-hoach-tai-cau-truc.md#L191)
- [Gộp / bỏ lớp đè CSS thừa](ke-hoach-tai-cau-truc.md#L195)
- [Cần quyết định giữ hay xóa (hỏi xác nhận)](ke-hoach-tai-cau-truc.md#L197)
- [Thứ tự `<script>` & `<link>` trong 4 file HTML (`index.html`, `dat-ban.html`, `login.html`, `admin.html`) và tương thích `file://`](ke-hoach-tai-cau-truc.md#L209)
- [Inline event handlers (`onclick`, `onsubmit`, `onchange`, `oninput`) trong HTML và template string JS](ke-hoach-tai-cau-truc.md#L212)
- [Script kiểm thử, build CSS & công cụ dòng lệnh](ke-hoach-tai-cau-truc.md#L214)
- [Đường dẫn tĩnh, route liên trang & backend Java](ke-hoach-tai-cau-truc.md#L219)
- [Khóa lưu trữ trình duyệt & quy tắc bất biến](ke-hoach-tai-cau-truc.md#L223)
- [Kiến trúc tải module JS](ke-hoach-tai-cau-truc.md#L231)
- [Phạm vi thực thi](ke-hoach-tai-cau-truc.md#L232)

### bao-cao-kiem-tra-code

- Lỗi đặt trùng qua giao thừa thuộc DB4. Ca kiểm thử đặt cùng bàn lúc 00:15 và 01:29 bị từ chối, 01:30 được chấp nhận.
- ID 6 dùng lại thuộc DB2/DB6. Kiểm thử xóa tài khoản mẫu, đăng ký hội viên rồi nạp lại snapshot cũ. Hội viên xuất hiện trong danh sách xuất của quản trị viên.

### ket-qua-ra-soat-2026-12-02

- Mục 1–3 ghi nhận mốc khôi phục, sửa nghiệp vụ và tách mã đã có từ phiên trước. Kiểm thử lại migration, ví hội viên, lịch sử, cửa sổ giữ bàn, quyền và thứ tự script.
- Mục 4 thuộc ARC. Frontend dùng localStorage, backend thử nghiệm dùng RAM. ERD 11 thực thể là cơ sở đối chiếu. Tích hợp SQL cần phê duyệt riêng.

## Kết quả xác minh ngày 03/12/2026

| Hạng mục | Trạng thái | Bằng chứng |
|---|---|---|
| DB1, DB4 | Hoàn thành và đã kiểm thử | Kiểm tra snapshot hỏng, quota, hai tab, ngày giao thừa, sức chứa và lịch cách nhau đúng 120 phút. Đồng bộ trạng thái bàn trước lần ghi seed đầu tiên. |
| DB2, DB3 | Hoàn thành và đã kiểm thử | Đăng nhập bằng mật khẩu, loại seed khỏi SQL. Chỉ ADMIN được sao chép từ cổng quản trị. Kiểm tra quyền khách/nhân viên/hội viên và tính bất biến của phiếu đã chốt. |
| DB5, DB6 | Hoàn thành và đã kiểm thử | Đổi, áp, trả và tiêu voucher, giữ lịch sử sau migration, tra cứu từng phiếu khi nhiều người có chung SĐT. Thanh toán hóa đơn 0 đồng hai lần giữ nguyên điểm. |
| J1, J2 | Hoàn thành và đã kiểm thử | Biên dịch Java 21 và chạy qua HTTP thật. Kiểm tra HEAD, header, loại nội dung 415, giới hạn 413, SĐT toàn số 0, UUID, xác nhận, giờ có giây và cạnh tranh trên cùng bàn. |
| UI1–UI4, M1–M3 | Đang thực hiện | Đã cập nhật phân trang, debounce, focus, modal, tra cứu, xác nhận/voucher, parser, bộ nạp GLB và bộ phát nhạc. Edge headless trên Windows đã mở 4 trang qua file và HTTP. Đã kiểm tra 7 màn hình quản trị, gửi biểu mẫu, nạp 2 GLB, hoạt ảnh AnYen_Life, phát nhạc và nhập đồng thời một MP3 hợp lệ với một tệp hỏng. |
| REF | Đang thực hiện | Đã tách storage, reservations, schema, seed, auth, voucher, bàn, các màn hình quản trị, đặt bàn, trang chủ, âm thanh, mô hình và CSS. Các callback inline, một phần CSS đè và facade dữ liệu vẫn còn. |
| QA | Hoàn thành và đã kiểm thử | 30/30 mục trong ba tệp kiểm thử (16 ca frontend, 4 ca con Java, 8 ca con trình duyệt và 2 ca cha). Bộ Java dùng tiến trình thật và cổng tạm. |

## Quyết định và công việc còn mở

- Hóa đơn 0 đồng được cộng 0 điểm. Quyết định ngày 03/12 về xuất SQL đã được thay thế khi chốt bản trình diễn. Cổng điều hành đã gỡ điểm vào chức năng này.
- Đã kết nối backend đặt bàn với SQL Server và thêm xác thực tài khoản nhân viên phía máy chủ. Còn đối chiếu/mở rộng nghiệp vụ so với [ERD 11 thực thể](erd-11-thuc-the.png), tích hợp frontend và hoàn thiện phân quyền chi tiết.
- Cần người dùng phê duyệt (DEL). Xóa cache, tài sản, chuyển hướng cũ, icon và chức năng thử nghiệm là những đề xuất có điều kiện.
- Phiên SQL hết hạn sau 8 giờ và thu hồi được qua logout; vô hiệu hóa tài khoản cũng chặn phiên ở request kế tiếp. Còn cần quy trình quản trị/thu hồi đồng loạt phiên và chính sách retention phiếu trước khi mở dịch vụ công khai.
- Chưa kiểm chứng trên thiết bị vật lý. Các dòng theo nhóm chỉ phản ánh hành vi có bằng chứng nêu trên. Đã đo tương phản bằng axe-core và mô phỏng khung 390 px. Chưa kiểm thử trên thiết bị cảm ứng vật lý.

## Mốc kiểm tra bổ sung

- Git đã lưu hai giai đoạn tại `d338eb2` và `c25b962`. Bản trước triển khai là `7b9c37c`.
- DB5 và QA. Sau khi giảm món xuống dưới ngưỡng, kiểm tra lại snapshot xác nhận đã trả voucher. Một lô chứa món sai bị từ chối nguyên lô. Phiên đăng ký bị từ chối lưu vẫn giữ đúng một tài khoản.
- J1 và J2. Khởi chạy từ JAR bằng JDK 21, giới hạn tần suất theo phút, CSP, dừng tiến trình, chọn bàn nhỏ nhất còn trống, tra lịch qua chỉ mục và xác nhận lặp lại đều có kiểm tra HTTP. Đã tìm được Maven 3.9.6 trong cache wrapper, chạy package và kiểm tra HTTP trực tiếp trên JAR do Maven đóng gói.
- M2. Hạn chờ tải playlist, xác minh trình duyệt đọc được tệp trước khi ghi IndexedDB và đồng bộ âm lượng, trộn bài, chế độ lặp giữa các tab. M3 đã thử cả hai nguồn mô hình.
- Khác biệt giữa đề xuất và bản triển khai. Giữ script cổ điển để mở trực tiếp từ đĩa. Giữ lớp màu cuối cascade và API UI dùng chung theo phương án tương thích của kế hoạch. Giữ mã phiếu, ví và thông tin liên hệ trong bản mô phỏng cho tới khi duyệt ánh xạ ERD.

## Kiểm thử xác nhận sau tái cấu trúc

| Mã | Phạm vi đã chạy | Kết quả |
|---|---|---|
| DB6 | Giữ ID lịch sử và dữ liệu người dùng khi nạp lại, chặn xóa bàn có đơn, từ chối tài khoản bị khóa | Đạt |
| UI1 | Mở trang đặt bàn, tạo phiếu trong hồ sơ thử riêng, tra bằng mã viết thường bỏ dấu gạch cùng số điện thoại, chuyển tab và đối chiếu hash | Đạt trên file và HTTP |
| UI2 | Trang đăng nhập chỉ liệt kê tài khoản mẫu, giữ đăng ký khi lỗi lưu phiên, kiểm tra quyền hàm xuất | Đạt |
| UI3 | Giới hạn 4 toast, ảnh món lỗi thay bằng SVG, badge xác nhận và phục vụ, Escape đóng biểu mẫu và role của hộp thoại | Đạt |
| UI4 | Bảy màn hình điều hành, biểu mẫu hóa đơn, đổi trạng thái, quyền và danh sách hội viên xuất | Đạt |
| M1 | Giới hạn khối ID3/FLAC/MP4, fixture FLAC có ảnh và MIME hợp lệ, MIME lạ, dữ liệu bị cắt | Đạt với các fixture đã chạy |
| M2, M3 | Đọc MP3, loại tệp hỏng khi chọn nhiều bài, hoạt ảnh AnYen_Life, tải cả hai mô hình ở hai chế độ | Đạt |
| REF | Kiểm tra đường dẫn và thứ tự script, render 4 trang, không tràn ngang ở 390 px; nội dung nhị phân MP3 có cùng Git blob với mốc đầu | Đạt |
| ARC | Đối chiếu SQL/DuAn1.sql và assets/models với mốc 7b9c37c | Không có diff |

Backend thử nghiệm dùng hạn mức mặc định riêng cho tạo phiếu và tra cứu. Các giá trị 60 và 240 yêu cầu/phút là lựa chọn triển khai cho loopback, có thể cấu hình từ môi trường. Chưa có đo tải để áp dụng cho môi trường triển khai chung.

Các mục chưa nghiệm thu toàn bộ gồm tương phản trên nền hình ảnh/gradient mà phép đo tự động chưa xác định, thao tác trên thiết bị cảm ứng vật lý và việc thay toàn bộ callback inline/CSS đè. Mỗi ca trong bảng chỉ xác nhận hành vi được mô tả. Quyết định kết nối frontend với Java, lưu bền và hợp đồng API hủy/nhận bàn/thanh toán phía máy chủ phụ thuộc phương án tích hợp ở mục 4 của báo cáo ngày 02/12.

- UI3. axe-core phát hiện chữ xanh nhạt trên nền sáng của liên kết đăng nhập ở trang chủ. Bỏ màu inline để dùng màu giao diện chung. Đo lại trên trang chủ, đặt bàn, đăng nhập và 7 màn hình quản trị: 0 vi phạm tương phản xác định tự động. Công cụ yêu cầu xem thủ công 37 lượt phần tử qua các màn hình, trong đó có phần tử xuất hiện lặp.
- UI4, DB4. Sơ đồ bàn, tra bàn trống và danh sách đơn tái sử dụng kết quả tra lịch, khu vực và số món trong cùng một lần render. Phạm vi dữ liệu chỉ tồn tại trong lần hiển thị hiện tại.

- REF và UI4. Danh sách đơn, bộ lọc trạng thái, các nút chỉnh món và danh mục thực đơn dùng sự kiện của phần tử chứa. Kiểm thử Edge bấm thêm/xóa món, đổi bộ lọc, mở/đóng phiếu và tra cứu mã phiếu qua biểu mẫu.

## Điều chỉnh phạm vi bản trình diễn

Mục tiêu hiện tại là nộp bài và trình diễn tại quán. Các đề xuất triển khai công khai, đo tải và tích hợp cho bản thương mại được để lại cho giai đoạn sau.

- Menu nhân viên gồm tiếp đón, đơn hàng, khách hàng. Menu quản trị gồm doanh thu, đơn hàng, thực đơn/bàn và nhân sự.
- Yêu cầu mới thay thế vị trí xuất SQL trước đây. Đã gỡ màn hình 11 bảng cùng tải JSON, khôi phục mẫu và điểm vào xuất SQL khỏi cổng trình diễn.
- Hồ sơ và tài khoản nội bộ cần xác nhận mật khẩu riêng trước mỗi lần lưu. Chủ quán thiết lập lần đầu trên trình duyệt trình diễn.

- Kiểm thử hồi quy Edge xác nhận quyền theo menu, công cụ kỹ thuật vắng mặt và yêu cầu xác nhận khi đổi trạng thái tài khoản hoặc sửa hồ sơ nhân viên.

## Xác minh ngày 04/12/2026

- DB4. Thử bàn đặt lúc 23:30:45 qua nửa đêm. Đơn lúc 01:30:44 bị từ chối và đơn lúc 01:30:45 được chấp nhận. Bản ghi cũ có giờ sai vẫn giữ bàn trong ngày ghi trên phiếu.
- UI1, UI2. Sơ đồ chờ khách chọn ngày và giờ còn nhận bàn. Khi chuyển sang ngày còn chỗ, trang tự chọn một khung giờ hợp lệ. Khách đọc được mã ngay sau khi gửi biểu mẫu và dùng mã cùng số điện thoại để tìm lại phiếu. Liên kết đăng nhập trong Lịch hẹn giữ đích quay về mục này.
- UI3, UI4, REF. Trường nhập và hộp chọn trong biểu mẫu quản trị dùng nhãn liên kết trực tiếp. Thay đổi ngày, giờ và số khách dùng chung một hàm. Nhấn thẻ bàn được xử lý tại phần tử chứa sơ đồ.
- J1, J2. Thử số điện thoại có khoảng trắng Unicode và biểu mẫu sai mã hóa. API trả 201 cho đơn hợp lệ và 400 kèm thông báo tiếng Việt cho lỗi mã hóa. Đã chạy kiểm thử HTTP trên JAR đóng gói từ mã nguồn bằng Maven và JDK 21.
- M2. Thử trên Edge với MP3 thật qua HTTP. Khi thu gọn trình phát, phần hiển thị phổ dừng vẽ. Khi phát tuần tự tới hết bài cuối và tắt chế độ lặp, trình phát dừng ở bài đầu.
- M2. Trên hai tab HTTP cùng địa chỉ, thêm và xóa bài ở một tab làm mới danh sách của tab kia. Bài đang chọn giữ vị trí 4 giây nếu vẫn còn, hoặc chuyển sang bài đi kèm nếu đã bị xóa. Khi IndexedDB bị tắt, cả nhạc đi kèm và tệp thêm trong phiên vẫn phát được.
- QA. Chạy chung ba tệp kiểm thử trên Node.js, JDK 21 và Edge. Đạt 32/32 mục (17 mục dữ liệu và UI dùng chung, 5 mục HTTP Java, 10 mục trình duyệt). Các trang chính chạy cả từ tệp và qua HTTP. Luồng khách gửi biểu mẫu đặt bàn, tra phiếu và đăng nhập từ mục Lịch hẹn đã chạy ở cả hai chế độ.

## Tiến độ backend SQL sau mốc audit

- Đã chạy trực tiếp script V1–V4 bằng sqlcmd trên SQL Server Express database kiểm thử cô lập; đủ 11 bảng ERD và 13 FK lõi. Chưa xác minh Flyway schema history trên database nghiệp vụ. Repository đặt bàn ghi khách hàng, hóa đơn và lịch sử trong một transaction; bàn được khóa để tuần tự hóa yêu cầu tranh chỗ; phiếu tồn tại sau khi backend restart.
- V4 lưu mã tra cứu cũ `HOA_DON.ma_cu` và chặn trùng bằng unique filtered index. Database nghiệp vụ người dùng chưa được chọn/cấu hình hoặc thay đổi.
- `POST /api/reservations` hỗ trợ `Idempotency-Key`: cùng khóa/cùng payload trả lại phiếu đã tạo; khác payload trả `409`. Khóa ứng dụng SQL Server tuần tự hóa retry đồng thời cùng khóa. Đây chưa phải giải pháp idempotency dùng chung cho các API thanh toán/voucher chưa được xây dựng.
- `/api/ready` kiểm tra kết nối database. Flyway hỗ trợ user riêng qua `ANYEN_MIGRATION_USER` và `ANYEN_MIGRATION_PASSWORD`; tài khoản ứng dụng nên chỉ có quyền runtime cần thiết.
- Backend phải đóng gói bằng Maven trước khi test/chạy; không còn đường biên dịch trực tiếp `javac` thiếu JDBC/Flyway/Hikari.
- Đã thêm SQL staff account: PBKDF2-HMAC-SHA256, provisioning chủ động, chỉ role `Nhân viên`/`Quản lý` được đăng nhập, token chỉ lưu dạng hash trong SQL và phiên tồn tại qua restart. Chế độ RAM vẫn dùng bootstrap key dùng chung; SQL RBAC hiện mới là kiểm soát vai trò nhân sự ở API quầy, chưa có quyền chi tiết theo hành động.
- Đã có công cụ sao lưu localStorage mã hóa AES-256-GCM, kiểm tra cấu trúc/ID/khóa ngoại và preflight tĩnh một số ràng buộc SQL tại `tools/local-data-backup.html`; test Node xác minh seed, hash tài khoản mẫu/cũ, mã tra cứu cũ và vòng mã hóa/giải mã. Preflight chưa kết nối database đích và không ghi SQL.
- Đã thêm `.github/workflows/ci.yml`: Windows CI đóng gói Java 21 và chạy frontend, backup/preflight, HTTP API tests. Chưa xác minh workflow chạy trên GitHub-hosted runner; SQL Server integration vẫn cần runner/database riêng.
- Còn mở P0: tích hợp frontend nghiệp vụ khỏi localStorage, SQL import/dry-run trên DB đích/đối soát/khôi phục, các domain API còn thiếu, quản trị nhân sự/thu hồi phiên, kiểm thử production/security và pipeline CI. Không xem các giai đoạn này là hoàn tất; SQL Express chỉ là môi trường thử nghiệm.
