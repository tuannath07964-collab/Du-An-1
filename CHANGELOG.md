# CHANGELOG - AnYen Reservation Concept

## 06/12/2026

### [2026-12-06] - Đồng bộ Java 25 LTS & Nâng cấp kiểm thử tích hợp SQL Server

#### Changed
- **Môi trường biên dịch và thực thi:** Chuẩn hóa build Maven và tiến trình test trên Java 25 LTS (Temurin 25.0.5.1+2), tránh chạy bytecode Java 25 trên runtime Java 21 gây `UnsupportedClassVersionError` (class version 69).
- **Kiểm thử SQL Server:** Điều chỉnh hóa đơn 0 đồng đặt trước 20–28 ngày và dùng `guests: 2` cho bàn B02, phù hợp giới hạn 30 ngày và sức chứa bàn.
- **Kiểm thử rollback importer:** Fixture nhập các bản ghi hợp lệ trước (bao gồm món #73001 giá 12500), sau đó gây lỗi tràn số ở món #73002 (`gia: 1e30`). Sau commit thất bại, kiểm tra đăng nhập hội viên mới trả 401 và dry-run lại vẫn `ready: true`.

#### Verified
- **In-memory, REST API và UI:** Theo kết quả chạy được cung cấp, `node --test tests/*.cjs` đạt 37 pass, 0 fail, 1 SQL integration test skipped khi không cấu hình DB (18.48 giây).
- **SQL Server integration:** Theo kết quả chạy được cung cấp, `node --test tests/sqlserver-persistence.cjs` đạt 1 pass, 0 fail trên SQL Server Express `AnYen_Reservation_Dev` (22.97 giây), bao gồm Flyway V1–V6, persistence qua 3 lần restart, concurrency/409, idempotency, RBAC, checkout 0 đồng và hai assertion rollback nêu trên.

- [Added] Báo cáo kiểm toán mã nguồn `docs/source-code-audit-2026-12-05.md`, đối chiếu migrations V1–V6, luồng admin SQL, importer, CI và ghi rõ bằng chứng kiểm thử/chưa kiểm chứng.
- [Added] Đặc tả OpenAPI 3.0 tại `docs/openapi.yaml` cho API đặt bàn, hội viên, nhân viên, hóa đơn, voucher và quản trị; thêm `docs/RUNBOOK.md` cho health/readiness, backup/restore và xử lý Flyway.
- [Test] Mở rộng SQL integration import để chèn dữ liệu hợp lệ trước bản ghi vượt giới hạn SQL; sau lỗi commit, xác nhận tài khoản không đăng nhập được và dry-run không phát hiện xung đột.
- [Changed] Đồng bộ README với trạng thái API SQL hiện tại và liên kết OpenAPI, runbook, đặc tả API quản trị.

## 05/12/2026
- [Changed] Nâng backend Java lên Java 25 LTS; Maven compiler target, GitHub Actions và hướng dẫn chạy đã đồng bộ. Script ưu tiên JDK từ `JAVA_HOME` và từ chối runtime thấp hơn 25.
- [Added] Chuyển `admin.html` khỏi AnyenDB sang Bearer SQL API: thực đơn/bàn/đơn, cập nhật món và tổng tiền, trạng thái, voucher, thanh toán/điểm, dashboard, khách hàng và quản lý nhân sự chỉ dành cho Quản lý.
- [Added] CLI `tools/import-local-backup.ps1` hỗ trợ `--dry-run`/`--commit`, giải mã AES-256-GCM, đối soát số lượng/ID trùng, kiểm tra ràng buộc và rollback toàn bộ transaction khi lỗi.
- [Changed] CI dùng SQL Server 2022 service trên Ubuntu và chạy bài SQL persistence/admin thay vì để test SQL bị skipped.
- [Test] Thêm test xác nhận admin không tải AnyenDB; mở rộng SQL integration cho quyền Quản lý, đổi voucher và thanh toán hóa đơn 0 đồng (0 điểm).
- [Added] `GET /api/tables/today` trả bảng điều phối tổng hợp theo ngày, không lộ thông tin liên hệ hoặc mã phiếu; trang chủ tải dữ liệu từ SQL API thay AnyenDB.
- [Added] API đăng ký/đăng nhập hội viên, xem hồ sơ/điểm/ví voucher và thu hồi phiên Bearer; mật khẩu dùng PBKDF2-HMAC-SHA256, hash phiên lưu SQL, đăng ký tạo tài khoản/hồ sơ/điểm/phiên trong một transaction.
- [Changed] `login.html` dùng SQL API thay AnyenDB, bỏ tài khoản mẫu lưu cục bộ; Bearer token được giới hạn trong `sessionStorage` theo tab. Flyway V5 thêm index truy vấn ví voucher.
- [Test] Bổ sung kiểm tra HTTP cho bảng công khai và chế độ SQL bắt buộc, cùng kịch bản SQL integration cho đăng ký, đăng nhập, ví, session persistence/revoke. SQL integration cần database cô lập có cấu hình.
- [Added] GitHub Actions CI cho build Java 25, kiểm thử frontend, backup/preflight và HTTP API trên Ubuntu.
- [Added] Flyway V4 thêm cột `HOA_DON.ma_cu` và unique filtered index để bảo toàn mã tra cứu cũ từ dữ liệu localStorage.
- [Added] Công cụ sao lưu localStorage bằng AES-256-GCM, xác thực 11 bảng/ID/khóa ngoại và preflight tĩnh tương thích SQL; chưa kết nối DB đích hay nhập dữ liệu.
- [Added] Tài khoản nhân viên riêng trong SQL mode, PBKDF2-HMAC-SHA256 password hashing, provisioner có kiểm tra email trùng và role.
- [Added] Bearer session hash lưu SQL Server, hết hạn sau 8 giờ, xác minh tài khoản hoạt động/vai trò theo từng request và thu hồi khi logout; thêm giới hạn đăng nhập 10 lần/phút và Flyway V3 index.
- [Changed] Trang quầy dùng email/mật khẩu ở SQL mode; bootstrap key chỉ còn dùng cho demo RAM.

## 04/12/2026

- [Added] `POST /api/reservations` hỗ trợ `Idempotency-Key` ổn định qua restart, khóa trùng đồng thời trên SQL Server, đồng thời kiểm thử trường hợp retry đổi payload.
- [Changed] `/api/ready` xác minh kết nối SQL; Flyway hỗ trợ thông tin đăng nhập migration riêng với kiểm tra cấu hình đồng bộ.
- [Fixed] Chạy backend và HTTP test bằng JAR Maven đóng gói để bảo đảm JDBC/Flyway/Hikari có trong classpath; script không còn thử biên dịch thiếu dependency bằng `javac`.
- [Added] Bổ sung migration SQL Server theo ERD 11 thực thể, cùng bảng phiên đăng nhập, ví voucher và idempotency. Thêm HikariCP, Microsoft JDBC Driver và Flyway vào backend.
- [Added] Backend đặt bàn có SQL Server repository, transaction serializable, row locking theo bàn, persistence sau restart và test SQL integration.
- [Changed] Backend quầy nhân viên thay `X-Staff-Key` cho mọi API bằng phiên Bearer thu hồi được qua đăng nhập và logout.
- [Changed] Giai đoạn source audit đã có báo cáo bằng chứng tại `docs/source-code-audit-2026-12-04.md`; các báo cáo audit cũ được chuyển vào `docs/archive/`.
- [Fixed] Kiểm tra trùng bàn đến từng giây ở ranh giới 120 phút, kể cả qua ngày. Trang đặt bàn chỉ hiển thị sơ đồ khi có khung giờ và hiển thị mã phiếu ngay sau khi đặt thành công.
- [Fixed] Gắn nhãn cho các trường trong biểu mẫu quản trị. Liên kết đăng nhập từ Lịch hẹn đưa hội viên về đúng lịch sau khi đăng nhập.
- [Fixed] API Java chuẩn hóa khoảng trắng Unicode trong số điện thoại và trả lỗi 400 bằng tiếng Việt khi dấu phần trăm trong biểu mẫu bị mã hóa sai.
- [Changed] Danh sách nhạc cá nhân cập nhật trên các tab cùng địa chỉ sau khi trình duyệt lưu thay đổi. Bài đang chọn giữ nguyên vị trí nếu còn trong danh sách.
- [Fixed] Khi thu gọn trình phát, phổ âm thanh dừng vẽ. Khi phát tuần tự hết danh sách và tắt lặp, trình phát dừng tại bài đầu. Bài lỗi ở cuối danh sách dừng thay vì thử phát liên tục.

- [Changed] Bản trình diễn dùng menu riêng cho nhân viên và quản trị viên. Cổng điều hành đã gỡ màn hình 11 bảng, tải JSON, khôi phục dữ liệu mẫu và xuất SQL.
- [Added] Chủ quán thiết lập mật khẩu xác nhận trên trình duyệt trình diễn. Mỗi lần lưu hồ sơ nhân viên hoặc thay đổi quyền truy cập đều cần nhập lại mật khẩu này.

## 03/12/2026

- Chuyển xuất SQL hội viên vào Cổng điều hành và kiểm tra quyền quản trị trước khi sao chép. Hóa đơn 0 đồng giữ nguyên điểm.
- Tách module dữ liệu, màn hình và media, sửa đồng bộ bàn và cập nhật kiểm thử frontend/Java. Chi tiết trong [sổ nhiệm vụ](docs/TASKS.md).

Tất cả các thay đổi, nâng cấp và bản vá lỗi quan trọng của dự án sẽ được ghi lại tại tệp này.

---

## 2026-12-02

- [Fixed] Giới hạn quyền chỉnh món, quyền của vai trò lạ và thao tác trên hóa đơn đã chốt.
- [Changed] Tách nhóm hàm định dạng và dashboard thành hai script tĩnh.

### Fixed
- Sơ đồ bàn và luồng tạo/sửa đơn tính đủ 120 phút giữ bàn qua nửa đêm, kể cả khi sang năm mới.
- Trang hội viên nhận diện tài khoản mẫu theo nguồn gốc bản ghi. Hội viên dùng lại ID cũ vẫn xuất hiện trong danh sách đã đăng ký và nội dung sao chép SQL.

### Added
- Thêm bộ workflow trợ lý trong `.agent/workflows/`: `audit.md` (kiểm tra tổng thể chuyên sâu theo 6 tiêu chí) và `organize.md` (rá soát cấu trúc thư mục và lập kế hoạch phân tách file).

### Changed
- Cập nhật `README.md` và `CHANGELOG.md` cho khớp với cấu trúc thư mục hiện tại (`frontend/src/`, `backend/`, `assets/vendor/`, `assets/fonts/`, `tools/`, `tests/`, `docs/`, `.agent/workflows/`) và toàn bộ các thay đổi mới nhất của dự án.

---

## 2026-12-01

### Added
- Thêm backend Java 21 thử nghiệm dùng bộ nhớ tại `backend/` (`pom.xml`, `run.ps1`, `vn.anyen.Server` trên `127.0.0.1`, mặc định cổng `8081`), cung cấp giao diện thử riêng (`booking.html`, `staff.html`) và các API chọn bàn (`GET /api/tables`), tạo đơn (`POST /api/reservations`), tra phiếu (`GET /api/receipts/{receipt}`), danh sách và xác nhận tại quầy (`GET /api/staff/reservations`, `POST /api/staff/confirm/{receipt}`), không cần SQL.
- Bổ sung bài kiểm thử tích hợp HTTP cho backend tại `tests/backend-reservations.cjs` (kiểm tra trùng lịch qua nửa đêm, xử lý đặt đồng thời `409`, quyền sở hữu phiếu và xác nhận nhân viên) và kiểm thử đơn vị cho `AnyenDB` tại `tests/check-reservations.cjs`.
- Bổ sung giao diện sáng giấy gạo – xanh trà trong `frontend/src/css/daylight.css` và bộ chú giải trạng thái bàn dùng chung `frontend/src/css/table-map.css` (xanh còn bàn, cam chờ xác nhận, đỏ đã xác nhận/đang phục vụ, xám bảo trì).
- Đóng gói đầy đủ tài nguyên cục bộ: thư viện `assets/vendor/` (`gsap-3.12.5.min.js`, `model-viewer-4.4.0.min.js`, `tailwind-3.4.17.css` + giấy phép), phông chữ WOFF2 tại `assets/fonts/` (`fonts.css` + giấy phép) và công cụ `tools/build-file-preview.cjs` sinh `assets/models/file-preview.js` để xem 2 mô hình GLB khi mở bằng `file://`.

### Changed
- Tái cấu trúc mã giao diện: xóa thư mục `src/` cũ ở gốc, tách toàn bộ CSS và JavaScript khỏi 5 trang HTML sang `frontend/src/` (`css/`, `js/data/`, `js/media/`, `js/pages/`, `js/ui/`); dữ liệu trình duyệt tiếp tục dùng các khóa `localStorage` và `IndexedDB` hiện tại.
- Đồng bộ bảng màu `daylight.css` cho toàn bộ 5 trang HTML; sơ đồ trang chủ tổng hợp bàn theo ngày hôm nay, còn Bước 02 của `dat-ban.html` hiển thị trạng thái theo ngày và giờ đang chọn.
- Cập nhật ví hội viên và bộ chọn ưu đãi hiển thị số lượt còn lại theo từng loại: đặt bàn giữ 1 lượt, hủy đơn hoặc gỡ ưu đãi trước thanh toán trả lượt về ví, thanh toán dùng 1 lượt; thu gọn thanh tiến trình thu ngân còn 3 mốc chính trong khi vẫn ghi đầy đủ bước xác nhận vào nhật ký.
- Chuyển `3d-source/scripts/create_restaurant_model.py` sang đường dẫn tương đối theo vị trí repo (thêm fallback `Filmic` nếu thiếu `AgX`); cập nhật `.gitignore` bỏ qua `__pycache__/`, `*.pyc` và `*.blend[0-9]*`.
- Di chuyển báo cáo rà soát vào `docs/bao-cao-kiem-tra-code.md` (theo dõi 2 lỗi đang mở trên `AnyenDB`) và nén 13 tệp lịch sử (11 bản HTML cũ, `archive/old-models/guardian-dragon.glb` và `3d-source/blender/restaurant-cube.blend1`) vào `archive/checkpoints.tar.xz`.

---

## 2026-11-30

### Added
- Bổ sung luồng ví ưu đãi cho hội viên: nhân viên mở mục Khách hàng trong `admin.html` để đổi điểm lấy voucher (`ANYEN10` 50 điểm, `LINHLONG50K` 100 điểm, `VIP15` 150 điểm); khách chọn ưu đãi khả dụng trong ví và xem tổng tạm tính khi đặt bàn.
- Thu ngân ghi nhận hình thức thanh toán sau bữa ăn; khách tra cứu bằng SĐT hiển thị ngày, giờ và trạng thái, còn trình duyệt đã lưu mã phiếu (`BookingReceipt`) có thể mở chi tiết đơn.

### Changed
- Điều chỉnh giao diện đặt bàn và sơ đồ hôm nay dùng màu cam cho bàn chờ xác nhận và màu đỏ cho bàn đã xác nhận hoặc đang phục vụ.
- Mô hình nhà hàng 3D tự xoay khi mở (trừ khi bật giảm chuyển động), chạm để dừng/tiếp tục, kéo để đổi góc nhìn và chọn tên khu vực dưới mô hình để xem chi tiết; Linh Long bắt đầu ở trạng thái nghỉ và thức giấc khi bấm nút.

---

## 2026-11-29

### Added
- Tra cứu từng phiếu bằng mã riêng và SĐT; sao chép mã tại xác nhận. Lưu tên và SĐT liên hệ theo đơn, kể cả khi hội viên đặt hộ.
- Điểm tham quan có vùng bấm tối thiểu 64 px, màu chọn, tạm dừng tự xoay khi tương tác và trở về góc ban đầu bằng Esc. Nút đánh thức phát lại hoạt ảnh của rồng theo yêu cầu.

### Fixed
- Trang chủ tải được rồng và nhà hàng khi mở trực tiếp bằng Edge. Bước thực đơn chia cột tiêu đề và ô tìm món theo chiều rộng khả dụng.

### Changed
- Hoàn tất lượt nghiệm thu lại trên Chrome, Blender và SQL Server; cập nhật bảng đối chiếu 19 mục trong báo cáo.

---

## 2026-11-28

### Fixed
- Sửa đường nâng cấp hóa đơn mẫu, lịch sử đơn và nhân viên phụ trách; tính lại trạng thái bàn khi mở dữ liệu đã lưu.
- Thống nhất cách chọn bàn theo giờ và kiểm tra số lượng món, voucher, tổng hóa đơn. Khi chuyển chi tiết sang hóa đơn khác, tính lại tổng cho cả hai đơn.
- Sơ đồ nội bộ mở được từng lịch hẹn của một bàn. Khi quản lý xóa hóa đơn, giao diện nêu rõ xử lý lịch sử; hóa đơn còn món được bảo vệ bởi kiểm tra tham chiếu.
- Bảng điều phối công khai hiển thị số bàn và số bàn thực sự đang phục vụ hôm nay. Bộ chọn tài khoản và xuất SQL chỉ lấy hội viên phù hợp; SQL giữ nguyên Unicode và dấu nháy.
- Loại bỏ CSS intro/cube cũ, sửa hiển thị hotspot, kết thúc tiếng gầm mở đầu bằng hoạt ảnh nghỉ và bỏ bộ hẹn giờ gầm lặp.
- Dùng chung một trình phát và một stylesheet trên ba trang khách, giữ visualizer, kéo thả, nhạc cá nhân, tiến độ và âm lượng khi chuyển trang.

### Changed
- Nạp GLB, JavaScript, phông chữ và CSS từ máy chủ của dự án. Đồng bộ mô hình, ảnh nhà hàng và bản Blender với kết quả xuất từ script.
- Đóng gói 13 tệp lịch sử có đối chiếu nội dung. Cập nhật cấu hình module Web trong IDE.
- Cập nhật README, hướng dẫn nhạc, ghi chú nâng cấp và báo cáo nghiệm thu.

---

## [v1.2.0] - 2026-11-27

### Added (Thêm mới)
- Thêm dữ liệu mẫu vào bảng `TAI_KHOAN` (tài khoản khách hàng `giahan.vip@gmail.com` và tài khoản khóa `khoa.thucap@nhahang.vn`).
- Thêm thông tin hồ sơ khách hàng vào bảng `KHACH_HANG` (Đỗ Gia Hân).

### Changed (Thay đổi / Nâng cấp)
- Cập nhật giao diện và luồng xử lý tại trang đặt bàn (`dat-ban.html`) và trang quản trị (`admin.html`).

### Fixed (Sửa lỗi)
- Khắc phục lỗi hiển thị dữ liệu / định dạng tiếng Việt Unicode (`NVARCHAR`).

### Database Notes (Lưu ý CSDL)
- Bản web khởi tạo dữ liệu mẫu từ AnyenDB. Phần xuất INSERT dành cho người sử dụng SQL Server riêng.

---

## [v1.1.0] - 2026-11-26

### Changed
- Hoàn thiện cấu trúc cơ bản các trang: `index.html`, `login.html`, `dat-ban.html`, `admin.html`, `quan-ly.html`.
- Tích hợp tài nguyên giao diện (`assets`, `3d-source`, `music`).
