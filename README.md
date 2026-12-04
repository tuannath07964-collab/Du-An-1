# An Yên — Website đặt bàn nhà hàng

Concept website đặt bàn nhà hàng đa trang (frontend hiện vẫn dùng localStorage cho 11 thực thể, nhạc dùng IndexedDB, mô hình 3D `<model-viewer>`) kèm backend Java 21 tại cổng `8081`, hỗ trợ SQL Server cho luồng đặt bàn và tài khoản/phiên nhân viên; phần frontend nghiệp vụ còn đang chuyển đổi.

---

Trước khi làm việc với dự án, đọc [Sổ tay quy tắc lập trình](so_tay_quy_tac_lap_trinh.md) trước tiên, sau đó đọc [quy định của dự án](READ_ME_FIRST.md), [ghi chú nâng cấp](UPGRADE-NOTES.txt) và [lịch sử thay đổi](CHANGELOG.md).

## Bố cục mã nguồn

```text
.
├── index.html                        # Trang chủ: intro Canvas/GSAP, Linh Long 3D, không gian 3D, đặt nhanh & điều phối hôm nay
├── dat-ban.html                      # Đặt bàn 3 bước, chọn món trước, ví ưu đãi & tab Lịch hẹn / Điểm thưởng
├── login.html                        # Đăng nhập, đăng ký hội viên (+50 điểm)
├── admin.html                        # Cổng điều hành (Nhân viên & Quản lý): tiếp đón, đơn hàng, doanh thu và nhân sự theo vai trò
├── quan-ly.html                      # Lối vào cũ tự động chuyển hướng sang admin.html
├── .agent/workflows/                 # Workflow hỗ trợ kiểm tra code (audit.md) & sắp xếp kiến trúc (organize.md)
├── frontend/src/
│   ├── styles/                       # tokens.css, daylight.css, components/ và pages/
│   └── js/
│       ├── data/anyen-db.js          # API chung cho các module dữ liệu, đặt bàn, hóa đơn và ví ưu đãi
│       ├── ui/anyen-ui.js            # Navbar dùng chung, toast, hộp thoại xác nhận, icon SVG & ảnh món ăn
│       ├── ui/booking-receipt.js     # Lưu SĐT gắn theo mã đặt bàn trên trình duyệt khách
│       ├── features/models-3d/model-loader.js     # Nạp mô hình GLB qua HTTP hoặc file-preview.js khi mở bằng file://
│       ├── features/music-player/player.js      # Trình phát nhạc nền chung, canvas visualizer & lưu nhạc cá nhân vào IndexedDB
│       └── pages/
│           ├── home/intro-loader.js         # Canvas 2D KVCore loader (có nút bỏ qua), GSAP & hoạt ảnh Linh Long
│           ├── home/space-viewer.js         # Tương tác mô hình nhà hàng 3D, 5 điểm tham quan & thanh công cụ góc nhìn
│           ├── home/quick-booking.js  # Form đặt nhanh & đồng bộ bảng điều phối / sơ đồ khu vực trên index.html
│           ├── booking.js            # Logic trang dat-ban.html (3 bước đặt bàn, modal bàn bận, ví ưu đãi, tra cứu)
│           ├── login/login-page.js              # Logic trang login.html (đăng nhập, đăng ký)
│           ├── admin.js              # Logic cổng nội bộ admin.html (drawer chống bấm nhầm x2, đổi điểm, báo cáo, nhân sự)
│           └── admin-redirect.js     # Script chuyển hướng cho quan-ly.html
├── backend/                          # Backend Java 21; SQL Server cho đặt bàn, RAM chỉ dùng demo cục bộ
│   ├── pom.xml                       # Cấu hình dự án Maven (vn.anyen:reservation-server:0.1.0, Java 21)
│   ├── run.ps1                       # Script biên dịch & khởi chạy server trên 127.0.0.1 (mặc định cổng 8081)
│   └── src/main/
│       ├── java/vn/anyen/
│       │   ├── Server.java
│       │   ├── controller/ReservationController.java
│       │   ├── service/ReservationService.java
│       │   ├── repository/ReservationRepository.java
│       │   ├── model/ (DiningTable.java, Reservation.java)
│       │   └── util/Json.java
│       └── resources/web/            # Giao diện thử riêng (booking.html, staff.html, app.js, booking.js, staff.js, style.css)
├── assets/
│   ├── fonts/                        # fonts.css, 5 họ font WOFF2 đóng gói cục bộ & tệp .LICENSE
│   ├── images/                       # Ảnh render phối cảnh restaurant-cube-render.png
│   ├── models/                       # guardian-dragon-rigged.glb, restaurant-cube.glb & file-preview.js
│   └── vendor/                       # gsap-3.12.5.min.js, model-viewer-4.4.0.min.js, tailwind-3.4.17.css & .LICENSE
├── music/                            # playlist.json, README.txt, tệp MP3 mẫu & thư mục covers/
├── 3d-source/                        # Tệp .blend gốc & script Blender create_restaurant_model.py
├── tools/                            # Tiện ích đóng gói GLB và sao lưu localStorage đã mã hóa
├── tests/                            # kiểm thử dữ liệu, HTTP Java và trình duyệt
├── docs/                             # TASKS.md, ERD và tài liệu rà soát dự án
├── archive/                          # checkpoints.tar.xz (nén các bản HTML lịch sử, mô hình rồng cũ & .blend1)
├── READ_ME_FIRST.md                  # Quy tắc bắt buộc khi tiếp nhận & chỉnh sửa dự án
├── UPGRADE-NOTES.txt                 # Nhật ký kỹ thuật & hướng dẫn nâng cấp dữ liệu trình duyệt
└── CHANGELOG.md                      # Lịch sử thay đổi theo ngày/phiên bản
```

---

## Chạy bản web tĩnh (Frontend)

Từ thư mục chứa `index.html`, chạy máy chủ HTTP nội bộ:

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Mở `http://127.0.0.1:8080/` bằng Chrome hoặc Edge có WebGL 2. Toàn bộ trang, mô hình 3D, nhạc mẫu, phông chữ và thư viện giao diện (`Tailwind 3.4.17`, `GSAP 3.12.5`, `model-viewer 4.4.0`) đều được phục vụ trực tiếp từ thư mục dự án, không phụ thuộc CDN ngoài. Hãy dùng lại đúng địa chỉ và cổng để giữ nguyên dữ liệu `localStorage` và `IndexedDB` của trình duyệt.

| Trang | Chức năng |
|---|---|
| `index.html` | Intro có nút bỏ qua (`#skip`), Linh Long 3D, khám phá nhà hàng theo 5 điểm tham quan, đặt nhanh và xem tình hình phục vụ trong ngày |
| `login.html` | Đăng ký (+50 điểm chào mừng), đăng nhập hội viên, chọn nhanh tài khoản mẫu |
| `dat-ban.html` | Đặt bàn 3 bước (chọn thời gian/số khách, chọn bàn theo khung giờ, chọn món & ưu đãi từ ví); tab `Lịch hẹn & Điểm thưởng` để xem thẻ hội viên, ví ưu đãi và tra cứu/hủy đơn |
| `admin.html` | Cổng nhân viên và quản lý: sơ đồ bàn & tiếp đón, tiếp nhận đơn, drawer gọi món an toàn chống bấm nhầm x2, thu ngân 4 mốc tiến trình, đổi điểm lấy ưu đãi, báo cáo và quản lý nhân sự |
| `quan-ly.html` | Lối vào cũ chuyển hướng sang `admin.html` |

### Giao diện, ví ưu đãi & sơ đồ bàn

- **Bảng màu & chú giải chung:** Giao diện giấy gạo và xanh trà dùng bảng màu trong `frontend/src/styles/daylight.css`; nút chính màu xanh ngọc đậm. Sơ đồ trang chủ tổng hợp bàn theo ngày hôm nay, còn Bước 02 ở `dat-ban.html` lọc theo ngày và giờ đang chọn. Cả hai trang dùng chung chú giải trong `frontend/src/styles/components/table-map.css`: xanh còn bàn, cam chờ xác nhận, đỏ đã xác nhận hoặc đang phục vụ, xám bảo trì.
- **Ví hội viên & ưu đãi:** Nhân viên mở mục **Khách hàng** trong `admin.html`, chọn ưu đãi rồi đổi điểm vào ví hội viên (`ANYEN10` cần 50 điểm, `LINHLONG50K` cần 100 điểm, `VIP15` cần 150 điểm). Ví hội viên và bộ chọn ưu đãi hiển thị số lượt còn lại theo từng loại; mỗi lượt đổi dùng cho một hóa đơn. Đặt bàn giữ một lượt, hủy đơn hoặc gỡ ưu đãi trước thanh toán trả lượt về ví, thanh toán tiêu một lượt.
- **Thu ngân & tra cứu:** Thu ngân ghi nhận hình thức thanh toán sau bữa ăn; thanh tiến trình hiển thị bốn mốc từ chờ xác nhận đến đã thanh toán. Khách lưu mã phiếu trên hộp xác nhận rồi nhập mã cùng số điện thoại đã đặt để tra lại lịch hẹn.
- **Tương tác mô hình 3D:** Mô hình nhà hàng tự xoay khi mở (trừ khi thiết bị bật giảm chuyển động); chạm để dừng/tiếp tục, kéo để xoay góc nhìn, chọn tên khu vực dưới mô hình để xem chi tiết và chuyển sang `dat-ban.html?zone=...`. Nhấn `Esc` để đóng thẻ điểm tham quan và đưa camera về góc ban đầu. Linh Long bắt đầu ở trạng thái nghỉ (`AnYen_Life`) và nút **Đánh thức Linh Long** phát lại hoạt ảnh gầm (`AnYen_Roar`).

---

## Chạy thử backend đặt bàn (Java 21)

Cần **JDK 21 và Maven** để đóng gói backend. Script dùng JAR thực thi kèm JDBC/Flyway/Hikari; nếu có `ANYEN_DB_URL`, backend bắt buộc dùng SQL Server và tự chạy Flyway. Nếu không có URL, nó dùng kho RAM chỉ cho demo cục bộ. Khi Maven không có trên `PATH`, script chỉ chạy JAR đã được đóng gói sẵn và không biên dịch nguồn bằng `javac`.

```powershell
powershell -ExecutionPolicy Bypass -File backend/run.ps1
```

Script đóng gói mã nguồn khi Maven có trên `PATH`; nếu không, cần có JAR đã build. Máy chủ chỉ lắng nghe trên loopback (`127.0.0.1`, mặc định cổng `8081`, có thể đổi bằng `-Port <cổng>`):

- Trang khách (bản thử backend): `http://127.0.0.1:8081/` hoặc `http://127.0.0.1:8081/dat-ban.html`
- Trang quầy nhân viên (bản thử backend): `http://127.0.0.1:8081/admin.html`
- Khi dùng RAM demo: mã bootstrap quầy tự sinh vào `%TEMP%\AnYen-backend-8081\staff-key.txt` hoặc nhận từ `ANYEN_STAFF_KEY`. Đây là khóa dùng chung chỉ cho demo.
- Khi dùng SQL Server: tạo tài khoản nhân viên riêng bằng provisioner bên dưới. Đăng nhập dùng email/mật khẩu, PBKDF2-HMAC-SHA256 (210.000 vòng); phiên Bearer lưu dạng SHA-256 trong SQL, hết hạn sau 8 giờ và có thể thu hồi qua `/api/staff/logout`. API quầy chỉ chấp nhận tài khoản đang hoạt động có vai trò `Nhân viên` hoặc `Quản lý`.

Tạo tài khoản quản lý đầu tiên sau khi cấu hình SQL environment và đóng gói JAR. Không đưa mật khẩu vào tham số dòng lệnh hoặc commit vào file:

```powershell
$env:ANYEN_STAFF_EMAIL = 'manager@example.com'
$env:ANYEN_STAFF_NAME = 'Quản lý nhà hàng'
$env:ANYEN_STAFF_ROLE = 'Quản lý'
$env:ANYEN_STAFF_PASSWORD = (Read-Host 'Mật khẩu (ít nhất 12 ký tự)' -AsSecureString |
  ForEach-Object { [System.Net.NetworkCredential]::new('', $_).Password })
java -cp backend\target\reservation-server-0.1.0.jar vn.anyen.security.StaffAccountProvisioner
Remove-Item Env:ANYEN_STAFF_PASSWORD,Env:ANYEN_STAFF_EMAIL,Env:ANYEN_STAFF_NAME,Env:ANYEN_STAFF_ROLE
```

Provisioner chỉ thêm tài khoản mới và từ chối email đã tồn tại; mật khẩu được lưu dưới dạng PBKDF2 hash. Có thể đặt `ANYEN_STAFF_ROLE` là `Nhân viên` để tạo tài khoản quầy. SQL mode không dùng `ANYEN_STAFF_KEY`.

Giao diện backend riêng phục vụ từ `backend/src/main/resources/web/` cho luồng chọn bàn → gửi đơn → nhân viên xác nhận → khách xem trạng thái. Danh sách bàn mẫu gồm 10 bàn (`B01`–`B04`, `VIP01`–`VIP03`, `HT01`–`HT03`). Khi có SQL URL, đơn lưu vào SQL Server, Flyway áp dụng migration và dữ liệu giữ sau restart; khi không có SQL URL, ứng dụng dùng kho RAM chỉ cho demo cục bộ. Mã phiếu là UUID ngẫu nhiên nếu không có khóa idempotency; khi gửi khóa, mã phiếu được tạo ổn định để hỗ trợ retry. Luồng này hiện chỉ tích hợp đặt bàn/xác nhận/tra phiếu; chưa nối toàn bộ thực đơn, thanh toán, ví ưu đãi hoặc AnyenDB frontend.

| API | Mục đích |
|---|---|
| `GET /api/tables?date=YYYY-MM-DD&time=HH:mm` | Danh sách bàn và trạng thái (`free`, `pending`, `confirmed`) trong khung giờ |
| `POST /api/reservations` | Tạo đơn; form URL-encoded gồm `date`, `time`, `table`, `guests`, `name`, `phone`; hỗ trợ `Idempotency-Key` |
| `GET /api/receipts/{receipt}` | Xem đúng đơn bằng mã UUID phiếu |
| `GET /api/staff/reservations` | Danh sách đơn tại quầy |
| `POST /api/staff/confirm/{receipt}` | Xác nhận đơn giữ chỗ |

API trả JSON. Các yêu cầu `POST` cần header `X-AnYen-Request: 1`; SQL mode dùng `POST /api/staff/login` với `email`/`password`, RAM demo dùng `key`. Bearer token gửi qua `Authorization: Bearer <token>`. Khóa `Idempotency-Key` từ 16–128 ký tự được băm ổn định thành mã phiếu: gửi lại cùng nội dung sẽ trả lại phiếu đã tạo, dùng lại khóa với dữ liệu khác nhận `409`. Hai đơn trùng bàn trong khoảng 120 phút (kể cả qua nửa đêm) nhận mã `409` cho yêu cầu đến sau; thời điểm cách nhau đủ 120 phút có thể đặt kế tiếp.

---

## Dữ liệu và quy tắc đặt bàn (AnyenDB)

[ERD hệ thống đặt bàn (11 thực thể)](docs/erd-11-thuc-the.png) là mô hình dữ liệu hiện hành của dự án. Chủ dự án đã bỏ tệp SQL/DuAn1.sql cũ. Bản trình diễn lưu dữ liệu trong trình duyệt.

- `frontend/src/js/data/anyen-db.js` quản lý 11 bảng mô phỏng (`VAI_TRO`, `TAI_KHOAN`, `NHAN_VIEN`, `KHACH_HANG`, `KHU_VUC`, `BAN`, `DANH_MUC`, `MON_AN`, `HOA_DON`, `CHI_TIET_HOA_DON`, `LICH_SU_HOA_DON`) trong `localStorage` dưới khóa `erd_11_thuc_the_nha_hang_v1`.
- Mỗi lượt đặt giữ một bàn trong `DINING_MINUTES = 120` phút. Khi khách chưa chọn bàn, hệ thống tìm bàn đủ chỗ nhỏ nhất còn trống trong khung giờ đã chọn.
- Hóa đơn đi theo luồng `Chờ xác nhận` → `Đã xác nhận` → `Đang phục vụ` → `Đã thanh toán` (hoặc `Đã hủy` từ các trạng thái chưa chốt). Đơn đã hủy hoặc đã thanh toán giải phóng khung giờ.
- Đây là bản concept chạy trên trình duyệt: tài khoản demo và mật khẩu nằm trong dữ liệu cục bộ, phân quyền giao diện chỉ phục vụ trình diễn. Khi triển khai thực tế cần xác thực, phân quyền và lưu trữ phía máy chủ. Hai lỗi trùng bàn qua nửa đêm và nhận nhầm hội viên dùng lại ID 6 đã có bản sửa và ca hồi quy. Xem [kết quả kiểm thử hai lỗi](docs/TASKS.md#bao-cao-kiem-tra-code).

---

## Kiểm thử

Chạy kiểm thử logic nghiệp vụ `AnyenDB` (Node.js):

```sh
node --test tests/check-reservations.cjs
node tests/local-data-backup.cjs
```

Trước khi chuyển dữ liệu trình duyệt sang SQL, mở `http://127.0.0.1:8080/tools/local-data-backup.html` trên cùng origin với ứng dụng, tạo tệp sao lưu mã hóa và kiểm tra lại bằng mật khẩu. Dữ liệu chỉ được xử lý trong trình duyệt; công cụ kiểm tra đủ 11 bảng, ID, khóa ngoại và preflight tĩnh một số giới hạn schema SQL. Preflight có thể báo blocker như hash tài khoản mẫu/cũ, mã tra cứu cũ và voucher; nó **không kết nối database đích**, không phải SQL dry-run. Tệp chứa dữ liệu cá nhân/thông tin xác thực nên phải giữ an toàn. Công cụ hiện chưa nhập vào SQL, chưa thay thế localStorage và chưa phải quy trình khôi phục production.

Đóng gói backend trước khi chạy kiểm thử tích hợp HTTP (cần JDK 21, Maven và Node.js):

```sh
mvn -f backend/pom.xml package
node --test tests/backend-reservations.cjs tests/check-reservations.cjs
```

GitHub Actions workflow tại `.github/workflows/ci.yml` chạy build Java 21, kiểm thử tầng dữ liệu, backup/preflight và HTTP API trên Windows. Workflow không kết nối SQL Server thật; kiểm thử SQL Server cần môi trường database cô lập riêng.

---

## Âm thanh và mô hình 3D

- **Trình phát nhạc:** Ba trang dành cho khách (`index.html`, `dat-ban.html`, `login.html`) dùng chung `frontend/src/js/features/music-player/player.js` và `frontend/src/styles/components/music-player.css`. Nhạc đi kèm khai báo tại `music/playlist.json`; nhạc người dùng tự thêm lưu trong IndexedDB `anyen-music`. Xem `music/README.txt` để thêm bài và ảnh bìa trong `music/covers/`.
- **Mô hình 3D:** Hai tệp GLB nằm trong `assets/models/` (`guardian-dragon-rigged.glb` dùng clip `AnYen_Roar` và `AnYen_Life`; `restaurant-cube.glb` cho không gian nhà hàng). Có thể mở trực tiếp `index.html` bằng `file://` trong Edge nhờ `assets/models/file-preview.js`. Sau khi thay đổi tệp GLB, chạy lệnh sau để đồng bộ bản xem từ ổ đĩa (bản chạy qua HTTP vẫn tải trực tiếp tệp `.glb`):

```sh
node tools/build-file-preview.cjs
```

Để dựng lại mô hình nhà hàng từ Blender (`3.6+` / `4.x`), chạy từ thư mục gốc dự án:

```sh
blender --background --factory-startup --python-exit-code 1 --python 3d-source/scripts/create_restaurant_model.py
```

Script ghi tệp Blender vào `3d-source/blender/restaurant-cube.blend`, xuất GLB vào `assets/models/restaurant-cube.glb` và ảnh PNG vào `assets/images/restaurant-cube-render.png`.

---

## Thư viện, bản lưu và tài liệu liên quan

- `assets/vendor/` chứa `model-viewer-4.4.0.min.js`, `gsap-3.12.5.min.js` và `tailwind-3.4.17.css` đã biên dịch. Khi thêm lớp tiện ích Tailwind mới vào portal, biên dịch lại từ thư mục gốc bằng:
  ```sh
  npx tailwindcss@3.4.17 --content "./*.html,./frontend/src/js/**/*.js" --minify -o assets/vendor/tailwind-3.4.17.css
  ```
- `assets/fonts/` chứa 5 họ chữ WOFF2 (`Bangers`, `Ma Shan Zheng`, `Permanent Marker`, `Playfair Display`, `Source Sans 3`) kèm `fonts.css` và giấy phép của từng họ chữ.
- `archive/checkpoints.tar.xz` lưu nén 13 tệp lịch sử (11 bản HTML cũ, mô hình rồng chưa rig `archive/old-models/guardian-dragon.glb` và bản sao lưu `3d-source/blender/restaurant-cube.blend1`). Dùng `tar -tf archive/checkpoints.tar.xz` để liệt kê; giải nén vào thư mục trống khi cần khôi phục.
- Tài liệu và quy trình khác: quy tắc làm việc tại `READ_ME_FIRST.md`, lịch sử thay đổi tại `CHANGELOG.md`, ghi chú nâng cấp tại `UPGRADE-NOTES.txt`, tiến độ tại `docs/TASKS.md`, và các workflow rà soát tại `.agent/workflows/`.

Nhân viên dùng sơ đồ bàn, đơn hàng và danh sách khách. Quản trị viên xem doanh thu, đơn hàng, thực đơn/bàn và nhân sự. Trước buổi trình diễn, chủ quán mở Nhân sự & Phân quyền và tự đặt mật khẩu xác nhận trên trình duyệt trình diễn. Mỗi lần lưu hồ sơ hoặc thay đổi quyền truy cập đều cần nhập lại mật khẩu riêng. Khách tra cứu bằng mã đặt bàn và số điện thoại. Thanh toán hóa đơn 0 đồng được cộng 0 điểm. Xem [tiến độ kiểm thử](docs/TASKS.md).

### Backend thử nghiệm

> Trạng thái triển khai: backend chọn SQL Server khi có cấu hình; các script schema V1–V4 đã được chạy kiểm tra trên database SQL Server Express cô lập. Database nghiệp vụ chưa được cấu hình trong môi trường hiện tại. Chế độ RAM chỉ là fallback demo. Frontend nghiệp vụ chính vẫn dùng localStorage; RBAC hiện mới giới hạn API cho hai vai trò nhân sự, chưa có phân quyền chi tiết theo từng hành động. Chưa production-ready.

### Database migration

- Schema SQL Server bám theo ERD 11 thực thể tại `docs/erd-11-thuc-the.png`.
- Flyway được dùng để quản lý phiên migration.
- Đã chạy trực tiếp script V1–V4 trên database kiểm thử SQL Server cô lập: đủ 11 bảng ERD và các quan hệ FK; V4 thêm cột/index lưu mã phiếu cũ. Chưa xác minh Flyway schema history trên database nghiệp vụ; database đó chưa được chọn/cấu hình hoặc thay đổi.
- HikariCP quản lý connection pool; Microsoft JDBC Driver kết nối SQL Server.
- Các trường bổ sung cho phiếu, phiên đăng nhập, ví voucher và idempotency nằm trong migration `V1`; `V3` thêm unique index cho session hash; `V4` giữ mã tra cứu phiếu cũ (`ma_cu`) với unique filtered index.
- Không áp dụng migration hoặc ghi dữ liệu nghiệp vụ vào database trước khi backup và dry-run migration localStorage thành công.
- Công cụ `tools/local-data-backup.html` tạo/kiểm tra bản sao lưu AES-256-GCM và preflight tương thích tĩnh; SQL import, dry-run trên database đích, đối soát và quy trình khôi phục vẫn chưa được triển khai.
- Cấu hình qua `ANYEN_DB_URL`, `ANYEN_DB_USER`, `ANYEN_DB_PASSWORD`; bật `ANYEN_REQUIRE_DATABASE=true` để server dừng thay vì âm thầm rơi về RAM. Khuyến nghị cấp `ANYEN_DB_USER` quyền DML tối thiểu và cấu hình riêng `ANYEN_MIGRATION_USER`/`ANYEN_MIGRATION_PASSWORD` cho Flyway; hai biến migration phải được đặt cùng nhau. Nếu bỏ trống, Flyway dùng tài khoản ứng dụng.
- Cấu hình `ANYEN_STAFF_LOGIN_LIMIT` để đổi giới hạn đăng nhập mặc định 10 lần/phút. Tài khoản nhân viên được tạo chủ động bằng `StaffAccountProvisioner`; không có mật khẩu mặc định hay tài khoản seed.
- `GET /api/health` là liveness; `GET /api/ready` kiểm tra kết nối database và trả `503` khi SQL chưa sẵn sàng.
- `docker-compose.yml` chỉ tạo SQL Server dev container; đặt mật khẩu mạnh trong `.env` (không commit) trước khi chạy.

Khi bỏ trống trường bàn, API chọn bàn còn trống có sức chứa nhỏ nhất phù hợp. Máy chủ cục bộ áp dụng mặc định 60 yêu cầu tạo phiếu, 240 yêu cầu tra phiếu và 10 lần đăng nhập nhân viên trong mỗi phút. Có thể đặt các biến môi trường `ANYEN_CREATE_LIMIT`, `ANYEN_RECEIPT_LIMIT` và `ANYEN_STAFF_LOGIN_LIMIT` trước khi khởi động. Khi chạm giới hạn, API trả HTTP 429 kèm `Retry-After`.

### Kiểm thử trình duyệt và bản đóng gói

Từ thư mục gốc, dùng Node.js 22 trở lên, JDK 21 và Microsoft Edge hoặc Chromium. `ANYEN_BROWSER` trỏ đến trình duyệt nếu dùng đường dẫn khác mặc định Windows.

```powershell
mvn -f backend/pom.xml package
$env:ANYEN_TEST_JAR = (Resolve-Path backend/target/reservation-server-0.1.0.jar).Path
node --test tests/check-reservations.cjs tests/backend-reservations.cjs tests/browser-smoke.cjs
```

Kiểm thử trình duyệt dùng hồ sơ tạm, mở bốn trang qua file và HTTP nội bộ, tra phiếu, mở cổng điều hành và kiểm tra mô hình 3D, hoạt ảnh, âm thanh. Chạy `mvn -f backend/pom.xml package` trước; kiểm thử HTTP dùng JAR Maven đóng gói, hoặc dùng đường dẫn tùy chọn `ANYEN_TEST_JAR`.
