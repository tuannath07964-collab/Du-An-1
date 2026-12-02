# Báo Cáo Rà Soát & Kế Hoạch Tái Cấu Trúc Dự Án An Yên

*(Lưu ý: Đây là báo cáo phân tích hiện trạng và đề xuất kiến trúc; chưa có tệp tin nào bị di chuyển hoặc chỉnh sửa tự động).*

Tóm tắt
• Hiện trạng: 4 file JS “phình to” ôm nhiều trách nhiệm — admin.js (1.792 dòng), anyen-db.js (1.759 dòng), anyen-music.js (1.651 dòng), booking.js (787 dòng) — cùng CSS chồng đè (daylight.css), đặt tên thiếu nhất quán, một số file rác/code chết và logic trùng lặp.
• Đề xuất: kiến trúc Hybrid Layered + Feature-based; giữ 4 trang HTML ở gốc, tách JS thành core/, data/, ui/, features/, pages/<trang>/, tách CSS theo lớp tokens → base → components → pages, backend/ Java 21 độc lập.
• Rủi ro chính: thứ tự <script>/<link> và khả năng chạy file://, inline onclick gọi hàm toàn cục, đường dẫn cứng trong test/tool, và các khóa lưu trữ trình duyệt tuyệt đối không được đổi.
• Cần xác nhận: giữ kiến trúc non-ESM hay chuyển sang ES Modules; thực hiện toàn bộ hay chỉ từng phần của kế hoạch tách & di chuyển.

---

## 1. Chẩn đoán sự lộn xộn hiện tại (Structure Smells)

### 1.1. Các file "phình to" (God files) ôm đồm quá nhiều trách nhiệm

| File | Quy mô thực tế | Các trách nhiệm đang bị nhồi chung |
| :--- | :--- | :--- |
| **`admin.js`** | `94.623 bytes` · `1.792 dòng` | Gộp 8 luồng trong cùng phạm vi: Auth gate nhân sự, Sidebar/RBAC, Sơ đồ bàn (`renderFloorMap`), Danh sách đơn (`renderOrdersView`), Slide-over Drawer chống bấm nhầm x2 (`openInvoiceDrawer`, staged cart, thanh toán), Khách hàng & đổi điểm voucher, Dashboard KPI/biểu đồ/nhật ký, và CRUD 11 bảng + form generator (`openEntityModal`, `handleEntityFormSubmit`) + backup/reset JSON. Toàn bộ hàm giao tiếp qua inline `onclick="..."`. |
| **`anyen-db.js`** | `79.120 bytes` · `1.759 dòng` | Gộp metadata schema `ENTITIES`, formatters/validators, dữ liệu mẫu (`createSeedData`), nâng cấp dữ liệu cũ (`repairLegacySeedTotals`, `repairLegacySeedHistory`), Auth/Session, RBAC, engine Voucher (`exchangeVoucher`, `applyInvoiceVoucher`), nghiệp vụ đặt bàn 120 phút, đồng bộ trạng thái bàn, thêm/sửa món, tra cứu/xác minh chủ đơn và xóa kiểm tra khóa ngoại. |
| **`anyen-music.js`** | `56.822 bytes` · `1.651 dòng` | Gộp chèn HTML widget (`insertAdjacentHTML`), engine Canvas 2D (`MusCore`: equalizer Bars + metaball Slime), wrapper IndexedDB (`DB`) + `localStorage` (`LS`), bộ parse ảnh bìa nhị phân ID3/FLAC/MP4 + `genCover`, Web Audio graph (`ensureGraph`) và controller phát nhạc/playlist/drag-drop. |
| **`booking.js`** | `39.555 bytes` · `787 dòng` | Gộp điều hướng tab/URL query/hash, chọn khung giờ & bàn, modal xử lý bàn bận (gọi nhân viên/thêm món), giỏ món đặt trước + ví ưu đãi và tab *Lịch hẹn & Điểm thưởng* (tra cứu SĐT/mã phiếu, hủy đơn). |
| **`anyen-music.css` & `home.css`** | `20.315 bytes` / `20.664 bytes` | `home.css` gộp layout trang chủ, 3D viewer, bảng điều phối và toàn bộ CSS hiệu ứng màn hình chờ KV loader trong các dòng dài bị nén khó đọc. |
| **`admin.html`** | `24.688 bytes` · `409 dòng` | Chứa 2 gate + 7 view + 3 modal trong một tệp HTML, phụ thuộc hàm global từ `admin.js`. |

### 1.2. Đặt sai vị trí, cấu hình lệch & đặt tên thiếu nhất quán

* **Hai UI trùng đường dẫn logic giữa static frontend và Java backend:** Thư mục gốc có `dat-ban.html` và `admin.html` (chạy `AnyenDB`), trong khi `Server.java` lại ánh xạ `/dat-ban.html` $\rightarrow$ `booking.html` và `/admin.html` $\rightarrow$ `staff.html` từ `backend/src/main/resources/web/`. Tên URL giống hệt nhau nhưng hành vi hoàn toàn tách biệt tùy cổng `8080` hay `8081`.
* **Phân cấp thư mục `frontend/src/js/pages/` không đồng đều:** Trang chủ được tách thành thư mục con `pages/home/` (`intro.js`, `space.js`, `reservations.js`), trong khi `admin.js` (1.792 dòng) và `booking.js` (787 dòng) lại đặt phẳng ngoài `pages/`.
* **Đặt tên lẫn lộn quy ước & ngôn ngữ:**
  * HTML gốc dùng tiếng Việt kebab-case (`dat-ban.html`, `quan-ly.html`), JS tương ứng dùng tiếng Anh (`booking.js`, `admin-redirect.js`), còn backend lại dùng `booking.html` và `staff.html`.
  * Tiền tố `anyen-` dùng nửa vời: `anyen-portal.css`, `anyen-music.css`, `anyen-db.js`, `anyen-ui.js`, `anyen-models.js`, `anyen-music.js` nhưng `daylight.css`, `home.css`, `table-map.css`, `booking-receipt.js` thì không.
  * Tài liệu ở gốc lẫn lộn quy ước: `README.md`, `CHANGELOG.md`, `READ_ME_FIRST.md`, `UPGRADE-NOTES.txt`, còn trong `docs/` là `bao-cao-kiem-tra-code.md`.
  * Định danh trong JS trộn Việt–Anh (`recalculateHoaDonTotals`, `appendLichSuHoaDon`, `selectedBanId`, `activePreorderCatId`).
* **Tệp nhạc chứa khoảng trắng & viết hoa:** `music/Phong thanh - Van Mai Huong.mp3` trái với khuyến nghị trong chính `music/README.txt` (tránh khoảng trắng/ký tự đặc biệt trong tên file).
* **Cấu hình IDE chưa khớp cấu trúc đa module:** `.idea/AnYen-Reservation-Concept.iml` vẫn khai báo thuần `WEB_MODULE`, chưa phản ánh module Java 21 (`backend/`).

### 1.3. File rác, file tạm, trùng lặp & code không còn tham chiếu

* **File biên dịch/IDE cục bộ:** `3d-source/scripts/__pycache__/create_restaurant_model.cpython-313.pyc` (`14.139 bytes`, đã nằm trong `.gitignore` nhưng vẫn tồn tại trên đĩa), `.idea/workspace.xml` chứa path máy cá nhân.
* **Thư mục rỗng:** `music/covers/` hiện trống.
* **Cấu hình build bị bỏ ngỏ:** `backend/pom.xml` có mặt nhưng cả `backend/run.ps1` lẫn `tests/backend-reservations.cjs` đều biên dịch trực tiếp bằng `javac`, không gọi Maven.
* **Chuyển hướng cũ & ghi chú lạc hậu:** `quan-ly.html` + `admin-redirect.js` chỉ chuyển hướng sang `admin.html`; `UPGRADE-NOTES.txt` dòng 27 vẫn nhắc thư mục `src` cũ thay vì `frontend/src`.
* **Code chết & CSS chồng đè:**
  * `home.css` dòng 41 còn selector chết `.ay-hs` và `.ay-hs-tag` (không còn dùng trong `index.html`).
  * `anyen-db.js` dòng 365–374 gán 10 tên ảnh `'goi-ngo-sen.jpg'`... nhưng không có tệp ảnh thật nên `anyen-ui.js` luôn bỏ qua và vẽ SVG fallback.
  * `daylight.css` dòng 62–161 phải dùng hàng loạt selector escape Tailwind + `!important` để đè màu tối vốn định nghĩa trước đó trong `home.css`, `anyen-portal.css` và các thẻ HTML.
* **Logic trùng lặp:**
  * `handleDateTimeChange()` và `handleGuestsChange()` trong `booking.js` lặp y nguyên cùng một thân hàm.
  * Danh sách 10 bàn mẫu (`B01–B04`, `VIP01–VIP03`, `HT01–HT03`) và luật giữ bàn 120 phút bị nhân đôi giữa `anyen-db.js` (JS) và `ReservationService.java`.
* **Trạng thái Git chưa chốt:** Nhiều thư mục mới đang `untracked` trong khi các file cũ (`src/`, `archive/html-versions/`, `bao-cao-kiem-tra-code.md` ở gốc, `restaurant-cube.blend1`) đang ở trạng thái `deleted` chưa commit.

---

## 2. Đề xuất sơ đồ cây thư mục mới (Proposed Tree)

Áp dụng kiến trúc **Hybrid Layered + Feature-based** phù hợp với đa trang HTML tĩnh không bundler (giữ tương thích cả `http://127.0.0.1` và `file://` qua script toàn cục hoặc build nối file) kết hợp module Java 21 độc lập:

```text
AnYen-Reservation-Concept/
├── index.html                        # Entry point trang chủ (giữ tại gốc cho static server & file://)
├── dat-ban.html                      # Entry point đặt bàn & thực đơn
├── login.html                        # Entry point đăng nhập & hội viên
├── admin.html                        # Entry point cổng điều hành nội bộ
│
├── frontend/
│   └── src/
│       ├── styles/                   # Phân lớp CSS: tokens -> base -> components -> pages (bỏ lớp patch đè)
│       │   ├── tokens.css            # Chuẩn hóa biến màu giấy gạo - xanh trà & typography làm theme gốc duy nhất
│       │   ├── base.css              # Reset, focus-visible, scrollbar, animation keyframes chung
│       │   ├── components/
│       │   │   ├── portal.css        # Card, nút, input, badge, modal, bảng (từ anyen-portal.css đã bỏ màu tối thừa)
│       │   │   ├── table-map.css     # Chú giải & trạng thái bàn dùng chung
│       │   │   └── music-player.css  # Stylesheet gọn cho trình phát nhạc (từ anyen-music.css)
│       │   └── pages/
│       │       ├── home.css          # Layout trang chủ (đã format lại nhiều dòng & bỏ CSS chết)
│       │       └── home-loader.css   # Tách riêng CSS màn hình KV intro loader khỏi home.css
│       │
│       └── js/
│           ├── core/                 # Hàm thuần & hằng số dùng chung (không đụng DOM)
│           │   ├── constants.js      # VOUCHERS, STATUSES, DINING_MINUTES, PAYMENT_METHODS, STORAGE_KEY
│           │   ├── formatters.js     # formatDate, formatDatetime, normalizeTime, normalizePhone, formatCurrency, escapeHtml
│           │   └── validators.js     # isValidDateStr, isValidTimeStr, isValidPhone, isValidEmail
│           │
│           ├── data/                 # Tách nhỏ anyen-db.js (1.759 dòng), giữ facade window.AnyenDB
│           │   ├── schema.js         # Định nghĩa 11 ENTITIES
│           │   ├── seed.js           # Dữ liệu mẫu khởi tạo
│           │   ├── storage.js        # loadDB, saveDB, resetDB, getNextId & legacy migrations
│           │   ├── auth.js           # Session, login, registerCustomer, logout, RBAC helpers
│           │   ├── vouchers.js       # Ví hội viên, đổi điểm, áp/tính ưu đãi
│           │   ├── reservations.js   # Kiểm tra 120 phút, trạng thái hóa đơn, thêm/sửa món, tra cứu, FK delete
│           │   └── index.js          # Ghép và xuất window.AnyenDB
│           │
│           ├── ui/                   # Thành phần UI dùng chung (tách từ anyen-ui.js & booking-receipt.js)
│           │   ├── icons.js          # Bộ SVG icons & renderDishVisual()
│           │   ├── feedback.js       # showToast(), openConfirmDialog()
│           │   ├── badges.js         # statusClass(), badge trạng thái/vai trò
│           │   ├── navbar.js         # renderTopNav(), bindTopNavEvents()
│           │   └── booking-receipt.js# Lưu SĐT theo mã phiếu trên trình duyệt khách
│           │
│           ├── features/             # Tính năng media dùng chung giữa các trang
│           │   ├── models-3d/
│           │   │   └── model-loader.js
│           │   └── music-player/     # Tách từ anyen-music.js (1.651 dòng)
│           │       ├── visualizer-core.js   # MusCore canvas 2D (Bars + Slime)
│           │       ├── idb-store.js         # IndexedDB anyen-music & sync localStorage
│           │       ├── cover-parser.js      # Parse ID3/FLAC/MP4 & genCover()
│           │       └── player.js            # Audio graph, UI dock & điều khiển phát
│           │
│           └── pages/                # Đồng bộ thư mục con cho mọi trang
│               ├── home/
│               │   ├── intro-loader.js      # Từ home/intro.js
│               │   ├── space-viewer.js      # Từ home/space.js
│               │   └── quick-booking.js     # Từ home/reservations.js
│               ├── booking/          # Tách từ booking.js (787 dòng)
│               │   ├── state.js             # State, URL params/hash routing, slot helper
│               │   ├── table-selector.js    # Chọn khu vực/bàn & modal xử lý bàn bận
│               │   ├── menu-cart.js         # Lọc thực đơn, giỏ hàng, ví voucher & tạm tính
│               │   ├── my-bookings.js       # Tab Lịch hẹn & Điểm thưởng, tra cứu SĐT, hủy đơn
│               │   └── init.js              # Gắn sự kiện & khởi chạy dat-ban.html
│               ├── login/
│               │   └── login-page.js        # Từ pages/login.js
│               └── admin/            # Tách từ admin.js (1.792 dòng)
│                   ├── auth-gate.js         # Auth gate, bootWorkspace & sidebar nav
│                   ├── floor-map.js         # View Sơ đồ bàn & Tiếp đón
│                   ├── orders-list.js       # View Đơn đặt bàn & Hóa đơn
│                   ├── invoice-drawer.js    # Drawer xử lý đơn, staged add & thu ngân
│                   ├── customers-view.js    # View Khách hàng & đổi điểm voucher
│                   ├── dashboard-view.js    # View Tổng quan KPI, biểu đồ & nhật ký
│                   ├── catalog-staff-view.js# Views Thực đơn/Bàn & Nhân sự/Tài khoản
│                   ├── advanced-crud.js     # View CRUD 11 bảng, form modal & backup/reset
│                   └── init.js              # Khởi tạo & điều phối view cho admin.html
│
├── backend/                          # Module Java 21 độc lập theo chuẩn Maven
│   ├── pom.xml
│   ├── run.ps1
│   └── src/main/
│       ├── java/vn/anyen/            # Server, controller, service, repository, model, util
│       └── resources/web/            # Giao diện thử tối giản cho backend (format nhiều dòng dễ đọc)
│
├── assets/                           # fonts/, images/, models/ (GLB + generated file-preview.js), vendor/
├── music/                            # playlist.json, README.txt, file .mp3 đặt tên kebab-case, covers/
├── 3d-source/                        # blender/*.blend & scripts/create_restaurant_model.py
├── tools/                            # build-file-preview.cjs (và script bundle/kiểm tra nếu cần)
├── tests/                            # check-reservations.cjs & backend-reservations.cjs
├── docs/                             # bao-cao-kiem-tra-code.md & tài liệu phân tích/kiến trúc
├── archive/                          # checkpoints.tar.xz
├── .agent/workflows/                 # audit.md, organize.md
├── READ_ME_FIRST.md                  # Giữ ở gốc theo quy định bất biến của dự án
├── UPGRADE-NOTES.txt                 # Giữ ở gốc vì được READ_ME_FIRST.md tham chiếu trực tiếp
├── README.md
├── CHANGELOG.md
└── .gitignore
```

### Vai trò các thư mục chính
* **`frontend/src/styles/`**: Tách rõ `design tokens` $\rightarrow$ `style nền` $\rightarrow$ `component` $\rightarrow$ `trang`, xóa bỏ lớp CSS `dark-then-override-by-daylight`.
* **`frontend/src/js/core/`**: Tiện ích thuần không phụ thuộc DOM, dùng chung cho tầng `data/`, `ui/` và `pages/`.
* **`frontend/src/js/data/`**: Tầng dữ liệu `AnyenDB`, chia rõ schema, seed, storage/migration, auth, voucher và reservation để dễ kiểm thử và sửa lỗi (đặc biệt 2 lỗi mở trong `docs/bao-cao-kiem-tra-code.md`).
* **`frontend/src/js/ui/` & `frontend/src/js/features/`**: Phân biệt rõ thành phần UI cơ bản (navbar, toast, modal, badge) với các module tính năng nặng về media/API trình duyệt (3D model loader, trình phát nhạc IndexedDB/Canvas).
* **`frontend/src/js/pages/`**: Mỗi trang HTML tương ứng một thư mục con độc lập (`home/`, `booking/`, `login/`, `admin/`), tránh file phình to.
* **`backend/`**: Giữ nguyên kiến trúc phân lớp Java (`controller`, `service`, `repository`, `model`, `util`) tách biệt hoàn toàn với frontend tĩnh.

---

## 3. Kế hoạch tách & di chuyển file (Migration Plan)

### 3.1. File cần tách nhỏ
1. **`frontend/src/js/pages/admin.js` (1.792 dòng)** $\rightarrow$ tách thành 9 module trong `frontend/src/js/pages/admin/`:
   * `auth-gate.js`, `floor-map.js`, `orders-list.js`, `invoice-drawer.js`, `customers-view.js`, `dashboard-view.js`, `catalog-staff-view.js`, `advanced-crud.js`, `init.js`.
2. **`frontend/src/js/data/anyen-db.js` (1.759 dòng)** $\rightarrow$ tách thành `core/` (`constants.js`, `formatters.js`, `validators.js`) + 7 module trong `frontend/src/js/data/` (`schema.js`, `seed.js`, `storage.js`, `auth.js`, `vouchers.js`, `reservations.js`, `index.js`) vẫn xuất ra `window.AnyenDB`.
3. **`frontend/src/js/media/anyen-music.js` (1.651 dòng)** $\rightarrow$ tách thành 4 module trong `frontend/src/js/features/music-player/`:
   * `visualizer-core.js`, `idb-store.js`, `cover-parser.js`, `player.js`.
4. **`frontend/src/js/pages/booking.js` (787 dòng)** $\rightarrow$ tách thành 5 module trong `frontend/src/js/pages/booking/`:
   * `state.js`, `table-selector.js`, `menu-cart.js`, `my-bookings.js`, `init.js` (đồng thời gộp `handleDateTimeChange` và `handleGuestsChange` thành 1 hàm `handleSlotOrGuestsChange()`).
5. **`frontend/src/js/ui/anyen-ui.js` (285 dòng)** $\rightarrow$ tách thành `icons.js`, `feedback.js`, `badges.js`, `navbar.js` (nếu muốn giữ gọn dưới 100 dòng/file, hoặc giữ nguyên `anyen-ui.js` nếu ưu tiên ít thẻ `<script>`).
6. **`frontend/src/css/home.css` & `frontend/src/css/daylight.css`** $\rightarrow$ format lại `home.css` (bỏ nén 1 dòng), tách phần `.kv*` sang `styles/pages/home-loader.css`, chuyển biến/class màu từ `daylight.css` vào `styles/tokens.css` và `styles/components/portal.css` để loại bỏ override `!important`.

### 3.2. File cần di chuyển / đổi tên chuẩn hóa

| Đường dẫn cũ | Đường dẫn mới đề xuất | Lý do |
| :--- | :--- | :--- |
| `frontend/src/css/*` | `frontend/src/styles/` (`tokens.css`, `base.css`, `components/*`, `pages/*`) | Tách lớp CSS rõ ràng, chuẩn hóa đặt tên |
| `frontend/src/js/media/anyen-models.js` | `frontend/src/js/features/models-3d/model-loader.js` | Gom theo tính năng |
| `frontend/src/js/pages/login.js` | `frontend/src/js/pages/login/login-page.js` | Đồng bộ cấu trúc thư mục con trong `pages/` |
| `frontend/src/js/pages/home/intro.js`, `space.js`, `reservations.js` | `frontend/src/js/pages/home/intro-loader.js`, `space-viewer.js`, `quick-booking.js` | Tên file khớp đúng vai trò thực tế |
| `music/Phong thanh - Van Mai Huong.mp3` | `music/phong-thanh-van-mai-huong.mp3` | Đúng quy ước kebab-case, bỏ khoảng trắng theo `music/README.txt` |

### 3.3. File có thể xóa bỏ, gộp chung hoặc dọn dẹp

* **Xóa khỏi đĩa / dọn cache:**
  * `3d-source/scripts/__pycache__/` (`create_restaurant_model.cpython-313.pyc`) — file sinh tự động của Python.
  * Selector chết `.ay-hs`, `.ay-hs-tag` trong `frontend/src/css/home.css` (dòng 41).
  * Các chuỗi `hinh_anh: '*.jpg'` không có file thật trong `MON_AN` (hoặc bổ sung ảnh thật vào `assets/images/dishes/`).
* **Gộp / bỏ lớp đè CSS thừa:**
  * Gộp `daylight.css` trực tiếp vào `tokens.css` + `portal.css` + `home.css` (và đổi dần các class màu tối viết cứng trong HTML/JS sang token chuẩn).
* **Cần quyết định giữ hay xóa (hỏi xác nhận):**
  * `quan-ly.html` + `frontend/src/js/pages/admin-redirect.js`: có thể xóa nếu không còn cần giữ link cũ `quan-ly.html`.
  * `backend/pom.xml`: giữ nếu có kế hoạch dùng Maven (`mvn compile`), hoặc xóa/ghi chú rõ nếu dự án chỉ dùng `javac` qua `backend/run.ps1`.
  * `UPGRADE-NOTES.txt`: giữ tại gốc để tuân thủ `READ_ME_FIRST.md` (chỉ sửa dòng 27 `src` $\rightarrow$ `frontend/src`), chưa di chuyển vào `docs/` nếu chưa có phê duyệt của Project Owner.
  * Hoàn tất `git add`/`git commit` để dọn trạng thái `deleted`/`untracked` đang dang dở của các file cũ (`src/`, `archive/html-versions/`, `bao-cao-kiem-tra-code.md`, `restaurant-cube.blend1`).

---

## 4. Cảnh báo rủi ro khi di chuyển (Import & Reference Check)

Nếu thực hiện tách và di chuyển hàng loạt các file trên, các điểm sau có nguy cơ gãy (*broken links*) cao nhất và cần xử lý đồng bộ:

1. **Thứ tự `<script>` & `<link>` trong 4 file HTML (`index.html`, `dat-ban.html`, `login.html`, `admin.html`) và tương thích `file://`:**
   * Dự án không dùng bundler và `index.html` cần chạy được cả trên `file://` (trình duyệt chặn `<script type="module">` trên `file://` vì CORS). Do đó nếu tách file JS bằng ES Module (`import`/`export`) mà không qua bước đóng gói hoặc server HTTP, `index.html` mở trực tiếp từ ổ đĩa sẽ lỗi; ngược lại nếu tiếp tục dùng non-ESM script, mọi file HTML phải khai báo đúng thứ tự phụ thuộc (`core/*` $\rightarrow$ `data/*` $\rightarrow$ `ui/*` $\rightarrow$ `features/*` $\rightarrow$ `pages/*`).
   * Thứ tự CSS hiện tại bắt buộc `daylight.css` đứng cuối cùng sau `tailwind-3.4.17.css`, `home.css`, `anyen-portal.css`, `anyen-music.css`. Gộp không cẩn thận sẽ làm lộ màu nền tối cũ hoặc mất độ tương phản chữ.
2. **Inline event handlers (`onclick`, `onsubmit`, `onchange`, `oninput`) trong HTML và template string JS:**
   * `dat-ban.html`, `admin.html`, `login.html` cùng chuỗi HTML sinh động trong `booking.js` và `admin.js` gọi trực tiếp hàm toàn cục (`switchSubTab`, `openInvoiceDrawer`, `openEntityModal`, `quickTransition`, `copyRegisteredSql`, v.v.). Tách module mà không gắn lại lên `window` hoặc chuyển sang `addEventListener` sẽ gây `ReferenceError` khi người dùng bấm nút.
3. **Script kiểm thử, build CSS & công cụ dòng lệnh:**
   * `tests/check-reservations.cjs` dòng 9 đọc cứng `../frontend/src/js/data/anyen-db.js` để nạp vào `vm.runInNewContext`. Tách `anyen-db.js` thành nhiều file mà không cập nhật test (hoặc không build file gộp) sẽ làm test gãy ngay.
   * Lệnh biên dịch Tailwind trong `README.md` dùng glob `--content "./*.html,./frontend/src/js/**/*.js"`. Nếu thay đổi đường dẫn JS hoặc sinh HTML từ nơi khác mà không cập nhật `--content`, bản build `assets/vendor/tailwind-3.4.17.css` sẽ thiếu class.
   * `tools/build-file-preview.cjs` dùng đường dẫn cứng `../assets/models/` và key `'assets/models/' + file` khớp với `data-model-src` trong `index.html`.
   * `3d-source/scripts/create_restaurant_model.py` tính thư mục gốc bằng `Path(__file__).resolve().parents[2]` và render path `"//../../assets/images/restaurant-cube-render.png"`, sẽ hỏng nếu đổi độ sâu thư mục `3d-source/scripts/`.
4. **Đường dẫn tĩnh, route liên trang & backend Java:**
   * `anyen-music.js` dòng 1589 & 1625 gọi `fetch("music/playlist.json")` và fallback `"music/Phong thanh - Van Mai Huong.mp3"`. Đổi tên file MP3 phải sửa đồng bộ cả `music/playlist.json` và `BUNDLED_FB`.
   * Các liên kết chéo giữa trang (`dat-ban.html`, `dat-ban.html#mine`, `dat-ban.html?zone=...`, `login.html`, `admin.html`, `index.html#space`) nằm rải rác trong 4 file HTML, `anyen-ui.js`, `space.js`, `reservations.js`, `login.js`.
   * `tests/backend-reservations.cjs` tìm cứng `../backend/src/main/java` và `../resources`; `Server.java` nạp tĩnh `/web/` từ classpath.
5. **Khóa lưu trữ trình duyệt & quy tắc bất biến:**
   * Tái cấu trúc JS tuyệt đối không được đổi các khóa `erd_11_thuc_the_nha_hang_v1`, `erd_11_thuc_the_session_tai_khoan_id`, `anyen.receipt.*`, `anyen.musicState`, `anyen.introSeen` và IndexedDB `anyen-music`.
   * `READ_ME_FIRST.md` nghiêm cấm chỉnh sửa tệp quy định khi chưa có sự đồng ý của Project Owner.

---

## 5. Các bước xác nhận trước khi thực thi

1. **Kiến trúc tải module JS:** Giữ kiến trúc **static non-ESM** (tách module nhưng giữ chạy trực tiếp qua cả `http://` lẫn `file://`, không cần bundler) hay chuyển sang **ES Modules** (`<script type="module">`) cho bản HTTP?
2. **Phạm vi thực thi:** Thực hiện toàn bộ kế hoạch tách & di chuyển file trên, hay chọn riêng từng phần (ví dụ: chỉ tách `admin.js` + `anyen-db.js` + `booking.js`, có xóa `quan-ly.html` và dọn `__pycache__` không)?