# Báo cáo kiểm tra toàn diện mã nguồn — An Yên Reservation Concept

Thư mục kiểm tra: `C:\Users\New\Downloads\AnYen-Reservation-Concept_Copy_01-fixed\AnYen-Reservation-Concept Copy 01`

> [!NOTE]
> Toàn bộ báo cáo dưới đây được tổng hợp từ việc đọc trực tiếp toàn bộ mã nguồn (`index.html`, `login.html`, `dat-ban.html`, `admin.html`, `quan-ly.html`, `src/*`, `music/*`, `3d-source/scripts/create_restaurant_model.py`, `README.md`, `UPGRADE-NOTES.txt`, `.idea/*`), kiểm tra cú pháp qua `node --check` & `py_compile`, kiểm tra cấu trúc file `.glb`, và chạy script kiểm thử logic `AnyenDB` trên Node.js. **Không có file nào trong thư mục dự án bị chỉnh sửa.**

---

## Tóm tắt nhanh

Dự án đang mang dấu vết rõ rệt của việc **ghép nhiều giai đoạn phát triển chồng lên nhau (chắp vá)** từ một bản single-file (`index.html` v15) sang mô hình đa trang (`login.html`, `dat-ban.html`, `admin.html`) cùng các bản vá UI/nhạc chưa hoàn tất:

- **Lỗi thực thi / Sai dữ liệu đang chạy:** Trình phát nhạc trên `index.html` luôn crash âm thầm khi đọc `music/playlist.json`; 2 hóa đơn seed (`#3`, `#5`) bị lệch tổng tiền 50.000 đ so với chi tiết món; 2 tài khoản seed (`#5`, `#6` — trong đó `#6` là nhân viên bị khóa) bị `login.html` phân loại nhầm thành "tài khoản mới đăng ký"; RBAC (`getVisibleRowsForTable`...) viết trong `anyen-db.js` nhưng không trang nào gọi; `create_restaurant_model.py` hardcode đường dẫn `D:\AnYen-Reservation-Concept`.
- **Chắp vá giữa các trang & module:** Có tới **2 phiên bản trình phát nhạc** (inline trong `index.html` vs `src/js/anyen-music.js` + `src/css/anyen-music.css`) lệch tính năng và lỗi khác nhau; `UPGRADE-NOTES.txt` mô tả một bản nâng cấp hoàn toàn khác không khớp code hiện tại; bản vá tương phản màu (`#98a59b` / `bg-black/*`) chỉ dán `!important` vào `login.html` & `dat-ban.html`, bỏ quên `admin.html`.
- **Code chết & CSS chồng lớp:** Riêng `index.html` chứa khoảng **9 lớp CSS loader/3D cũ chồng đè lên nhau** bằng `!important` cùng một đoạn `<script>` xoay khối CSS cube đã xóa HTML.
- **Phình repo:** ~153 MB file lưu trữ lịch sử (`archive/html-versions/` + `archive/old-models/`) và file backup Blender `.blend1` đang nằm chung trong thư mục/Git.

---

## 1. Các lỗi hỏng thực tế & sai lệch dữ liệu (Cần sửa trước)

### 1.1. Trình phát nhạc trên `index.html` luôn lỗi khi đọc `music/playlist.json` + 404 ảnh bìa
- **File:** [index.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/index.html#L979-L987), [playlist.json](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/music/playlist.json#L1-L10)
- **Chi tiết:**
  - `music/playlist.json` có cấu trúc object `{"tracks": [...]}`.
  - Trong `index.html` (dòng 982–983), code viết `fetch("music/playlist.json")...then(pl => { const bundled = pl.map(...) })` — gọi `.map()` trực tiếp lên object nên **luôn ném `TypeError: pl.map is not a function`** và rơi vào `.catch()`, quay về dùng mảng cứng `BUNDLED_FB`. Mọi bài hát thêm vào `music/playlist.json` theo hướng dẫn ở [music/README.txt](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/music/README.txt) đều bị `index.html` bỏ qua.
  - Ở `src/js/anyen-music.js` (dòng 325) đã có người vá lỗi này (`data.tracks`), nhưng quên vá lại `index.html`.
  - Ngoài ra, `BUNDLED_FB` trong `index.html` (dòng 979) trỏ `coverSrc: "music/covers/phong-thanh.jpg"`, nhưng thư mục `music/covers/` đang **trống rỗng** → gây lỗi 404 (hoặc CORS fail trên `file://`) mỗi lần phát/hiển thị chip bài hát.

### 1.2. Sai lệch toán học trong dữ liệu mẫu (`HOA_DON` vs `CHI_TIET_HOA_DON` & `LICH_SU_HOA_DON`)
- **File:** [anyen-db.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-db.js#L410-L496)
- **Chi tiết (đã kiểm chứng bằng script chạy `AnyenDB`):**
  - **`HOA_DON #3`** (dòng 419–421): ghi `tong_tien_goc: 1475000`, `tien_giam: 221250`, `tong_thanh_toan: 1253750`. Nhưng tổng `CHI_TIET_HOA_DON` của đơn `#3` (dòng 476–478: `770.000 + 590.000 + 65.000`) chỉ là **`1.425.000 đ`** (lệch **50.000 đ**). Ngay khi nhân viên thêm/bớt bất kỳ món nào ở `admin.html`, `recalculateHoaDonTotals` chạy lại khiến hóa đơn tự động sụt mất 50.000 đ.
  - **`HOA_DON #5`** (dòng 459–461): ghi `tong_tien_goc: 685000`, `tong_thanh_toan: 685000`. Nhưng tổng `CHI_TIET_HOA_DON` của đơn `#5` (dòng 481–482: `340.000 + 295.000`) chỉ là **`635.000 đ`** (cũng lệch **50.000 đ**).
  - **`LICH_SU_HOA_DON` đơn `#5`** (dòng 494–495): nhảy cóc từ `'Chờ xác nhận'` (log #10) thẳng sang `'Đang phục vụ' → 'Đã thanh toán'` (log #11), thiếu 2 bước chuyển trạng thái ở giữa.
  - **`HOA_DON #4`** (dòng 432 & 493): `LICH_SU_HOA_DON` #9 ghi nhận `nguoi_thuc_hien_id: 4` (tài khoản lễ tân), nhưng `HOA_DON #4` lại để `nhan_vien_id: null`.

### 1.3. `login.html` gán nhầm 2 tài khoản seed (`#5`, `#6`) thành "Tài khoản mới đăng ký"
- **File:** [login.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/login.html#L243-L315), [anyen-db.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-db.js#L314-L321)
- **Chi tiết:**
  - `TAI_KHOAN` seed có 6 bản ghi (`id` 1..6).
  - Nhưng `login.html` dòng 243 & 282 hardcode mốc `Number(acc.id) <= 4` để tách tài khoản mẫu khỏi tài khoản mới đăng ký.
  - Hệ quả:
    - Tài khoản seed `#5` (`giahan.vip@gmail.com` — Đỗ Gia Hân) và **`#6` (`khoa.thucap@nhahang.vn` — tài khoản nhân viên đang bị khóa!)** bị đẩy xuống mục *"Tài khoản mới đã lưu vào Database"* và bị xuất ra trong *"Xuất SQL INSERT"*.
    - Đáng chú ý, `renderDemoAccounts()` (dòng 252, 261, 268) có hẳn nhánh UI riêng cho `locked` (`"Đang khóa"` / `"Kiểm tra khóa"`), chứng tỏ ban đầu hàm này dùng để hiển thị cả `#6`, rồi sau bị vá `<= 4` khiến logic `locked` ở danh sách mẫu trở thành code chết còn `#6` bị rơi nhầm xuống danh sách hội viên mới.

### 1.4. Hệ thống phân quyền RBAC trong `anyen-db.js` hoàn toàn không được sử dụng
- **File:** [anyen-db.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-db.js#L724-L801), [anyen-db.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-db.js#L855-L987)
- **Chi tiết:**
  - Các hàm `getAllowedEntitiesForRole`, `canCreateInTable`, `canUpdateInTable`, `canDeleteInTable`, `getVisibleRowsForTable` được mô tả khá kỹ trong [README.md](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/README.md#L328), nhưng **0 file nào** (`index.html`, `login.html`, `dat-ban.html`, `admin.html`, `anyen-ui.js`) gọi đến chúng — mọi màn hình đều đọc thẳng `AnyenDB.getDB()`.
  - `transitionInvoiceStatus(hoaDonId, newStatus)` không hề kiểm tra quyền hay chủ sở hữu: kể cả ở trạng thái chưa đăng nhập (`GUEST`), gọi hàm này vẫn hủy được bất kỳ đơn nào (kể cả đơn đang phục vụ), và `getActorAccountId()` (dòng 855–862) sẽ âm thầm fallback về `store.TAI_KHOAN[0]` — tức là ghi vào `LICH_SU_HOA_DON` rằng **Quản lý (`id=1`)** là người thực hiện thao tác của khách vãng lai.

### 1.5. Xung đột giữa logic "theo khung giờ" và trạng thái `BAN.trang_thai` toàn cục
- **File:** [anyen-db.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-db.js#L878-L904), [dat-ban.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/dat-ban.html#L331-L334), [admin.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/admin.html#L651-L685)
- **Chi tiết:**
  - `createReservation` kiểm tra trùng bàn theo ngày + khung giờ 120 phút (`findTableConflict`).
  - Nhưng `syncTableStatusFromInvoices` lại gán một trạng thái duy nhất lên `BAN.trang_thai` mà **không lọc theo ngày/giờ**: nếu nhân viên tạo một đơn `'Đã xác nhận'` cho **tháng sau** trên bàn `B02`, bàn `B02` lập tức chuyển thành `'Đã xác nhận'` ngay hôm nay.
  - Ở `dat-ban.html` (dòng 331): `selectTableCard` chặn mọi bàn có `tb.trang_thai === 'Đã xác nhận' || 'Đang phục vụ'` bằng modal bàn bận, **bất kể khách đang chọn ngày mai hay khung giờ trống khác**. Đồng thời đổi `#res-date` / `#res-time` chỉ gọi `updateSummary()` chứ không gọi `renderZoneTables()`, nên sơ đồ bàn không bao giờ cập nhật theo ngày/giờ đang chọn.
  - Ngược lại, `syncTableStatusFromInvoices` bỏ qua trạng thái `'Chờ xác nhận'`, nên bàn có đơn `'Chờ xác nhận'` vẫn hiện chấm xanh `"Trống"` trên `dat-ban.html`; khách chọn xong điền form bấm gửi mới bị `findTableConflict` báo lỗi.
  - Ở `dat-ban.html` (dòng 496): lần đầu vào trang gọi `pickAvailableTable(guests, null)` thiếu `ngayDat` và `gioDen`, có thể tự chọn sẵn một bàn đang trùng đơn `'Chờ xác nhận'`.

---

## 2. Chắp vá & Lệch đồng bộ giữa các file / phiên bản

### 2.1. `UPGRADE-NOTES.txt` hoàn toàn không khớp code thực tế
- **File:** [UPGRADE-NOTES.txt](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/UPGRADE-NOTES.txt#L1-L18)
- **Chi tiết:** File ghi chú này mô tả một bản nâng cấp khác hẳn (hoặc chưa từng được ghép/đã bị ghi đè):
  1. Nói hotspot 3D có kích thước `46px` và vòng tròn lan tỏa (*expanding rings*) → Thực tế `.ay-hs-dot` trong [index.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/index.html#L98) là `22px` (`18px` trên mobile) và không có vòng lan tỏa.
  2. Nói trình phát nhạc thu gọn bằng *down-chevron* và hiện *compact floating music pill* → Thực tế dùng nút tròn `#muFab` icon nốt nhạc / dấu `×`.
  3. Nói *"Removed all user-local audio import controls and file picker"* → Thực tế nút `+ Thêm nhạc` (`#muFile`), kéo thả `.mu-drop`, `Xóa hết`/`Xóa thêm`, và `IndexedDB` vẫn còn nguyên ở cả `index.html` lẫn `src/js/anyen-music.js`.
  4. Nói có *"GTA-inspired selection panel: category filters, cover-art slots..."* và mảng `publisherTracks` (`ambient`, `piano`, `jazz`) trỏ `assets/music/...` → Không hề tồn tại ở file nào (dù `music/playlist.json` có trường `"category": "ambient"`).
  5. Nói visualizer chỉ còn hàng cột phản ứng âm thanh và đã bỏ chữ `"AN YEN AUDIO"` → Thực tế `index.html` vẫn dùng visualizer slime/metaball tan chảy (`MusCore`), còn `src/js/anyen-music.js` thì bỏ hẳn visualizer (không có cả hàng cột).

### 2.2. Hai bản trình phát nhạc tách rời và chứa bộ lỗi khác nhau
- **Files:** [index.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/index.html#L703-L991) vs [anyen-music.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-music.js) + [anyen-music.css](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/css/anyen-music.css)
- **Các điểm chắp vá & lỗi cụ thể ở `src/js/anyen-music.js`:**
  - **Kéo-thả giả:** Render `<div class="mu-drop">Kéo thả bài hát vào đây</div>` (dòng 31) nhưng không có sự kiện `dragenter`/`dragover`/`drop` nào — kéo file MP3 vào `dat-ban.html`/`login.html` sẽ khiến trình duyệt mở thẳng file và thoát khỏi trang.
  - **Chọn file lỗi nhỏ nhiều chỗ:** `fileIn.change` (dòng 251–262) không lọc trùng, không reset `fileIn.value = ''` (xóa bài rồi thêm lại chính bài đó không chạy), không đọc `duration` (`probe`) nên luôn hiện `–:––`, không tự phát khi danh sách đang rỗng, thiếu phím `Enter`/`Space` trên `#muAdd`.
  - **Xóa bài làm lệch con trỏ `cur`:** `list.click` (dòng 267–274) nếu xóa bài có `i < cur` thì không giảm `cur--` (lệch tên/trạng thái bài đang phát); nếu xóa bài cuối cùng (`tracks.length === 0`) thì không dừng `audio` và không `revokeObjectURL`.
  - **Listener `seekOnce` bị chồng:** `load(..., startTime)` (dòng 171–176) gắn `loadedmetadata` mà không gỡ listener cũ nếu người dùng đổi bài nhanh trước khi bài trước load xong metadata.
  - **Chênh âm lượng giữa các trang:** `anyen-music.js` (dòng 114) dùng `audio.volume = v` (tuyến tính), còn `index.html` (dòng 884) dùng `volume * volume` (bình phương) → cùng mức slider nhưng sang trang khác âm lượng bị to/nhỏ bất thường.
  - **Thiếu đồng bộ thứ tự & tên bài:** `index.html` sort theo `order` và `clean(name)`, còn `anyen-music.js` nối mảng thô `bundled.concat(rs)` và chỉ cắt đuôi file → chỉ số `cur` trong `anyen.musicState` có thể trỏ nhầm bài khi chuyển trang.
  - **Biến chết & thiếu cập nhật accessibility:** `chipTok` (dòng 121) tạo nhưng không kiểm tra race-condition; `bShuf`, `bRep`, `bMute` (dòng 296–301) không cập nhật `aria-label`; `audio` thiếu sự kiện `error` để bỏ qua bài lỗi; `clearBtn` (dòng 244) reset luôn bài bundled đang phát về đầu (`0:00`).
- **Các điểm lỗi riêng ở trình phát nhạc `index.html`:**
  - **Autoplay toast lỗi khi chuyển trang:** Khi `anyen.musicState.playing === true` từ `dat-ban.html` quay về `index.html`, trình duyệt chặn `audio.play()` khi chưa có tương tác người dùng; `index.html` (dòng 908) không xử lý `resumeOnClick` như `anyen-music.js` mà hiện thẳng toast báo lỗi `"Không phát được bài này"`.
  - **Rò rỉ `AudioContext` trên `file://`:** `ensureGraph()` (dòng 882) tạo `new AC()`, thấy `file:` thì gán `ctx = null` mà không gọi `ctx.close()` → mỗi lần bấm Play tạo thêm 1 `AudioContext` treo (dễ chạm giới hạn của trình duyệt). Và nếu phát file local `blob:` trước rồi chuyển sang bài bundled trên `file://`, `createMediaElementSource` đã gắn sẵn sẽ làm mất tiếng bài bundled do CORS.
  - **Cho phép xóa nhầm bài mặc định:** `renderList()` (dòng 892) render nút `✕` cho cả bài bundled (`Phong Thanh`), xóa xong bấm Play lại tự bật hộp thoại chọn file.
  - **Nút "Xóa hết" tự hồi sinh bài hát:** `clearAll()` (dòng 916) xóa sạch rồi `setTimeout(..., 200)` tự nạp lại `BUNDLED_FB` (chứ không phải `playlist.json`).
  - **Throttle bằng modulo đồng hồ:** Dòng 933 dùng `Date.now() % 400 < 90` để quyết định lúc lưu `localStorage`; dòng 937 `seek.change` quên gọi `saveMusicSync()`.
  - **Biến `dirty` khai báo sau khi dùng:** `setPlaying()` (dòng 894) gán `dirty = true`, trong khi `let ... dirty = true` nằm tận dòng 955 (rủi ro TDZ nếu gọi sớm). `setMedia()` (dòng 895) hardcode `artist: "An Yên"` thay vì `t.artist`.
- **CSS lệch:** [anyen-music.css](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/css/anyen-music.css#L2) đặt các biến toàn cục vào `:root` (`--mint`, `--cream`, `--paper`, `--muted`, `--mu-viz-h` dù file này không có visualizer), thiếu CSS cho `.is-drag`, `.mu-rip`, `:focus-visible`, và luôn hiện nút `✕` thay vì chỉ hiện khi hover trên desktop như `index.html`.

### 2.3. Vá CSS tương phản cục bộ bằng `!important`, bỏ sót `admin.html`
- **Files:** [login.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/login.html#L13-L16), [dat-ban.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/dat-ban.html#L13-L17), [admin.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/admin.html)
- **Chi tiết:**
  - Để tăng độ sáng chữ xám và nền tối, ai đó đã dán thẻ `<style>` đè `.text-\[\#98a59b\] { color: #c4d1c7 !important }` và `.bg-black\/25 ...` trực tiếp vào `<head>` của `login.html` và `dat-ban.html` (riêng `login.html` còn thiếu `.bg-black\/30`).
  - Trong khi đó, **`admin.html` dùng `.text-[#98a59b]` tới 64 lần và `.bg-black/25|30|35` tới 19 lần nhưng hoàn toàn không có đoạn CSS vá này**, còn `src/css/anyen-portal.css` cũng không chứa nó.
- **Xung đột font trong `anyen-portal.css`:**
  - [anyen-portal.css](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/css/anyen-portal.css#L50-L70) ép `h1, h2, h3` dùng font hiển thị `'Bangers'` và `font-weight: 400 !important`. Vì vậy các thẻ nhỏ như `h3` tên món ăn (`text-sm font-semibold` ở [admin.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/admin.html#L1507)), tên khách hàng (`L1255`), hay `h2` (`text-xs` ở [login.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/login.html#L157)) đều bị ép thành chữ comic viết hoa Bangers và mất `font-semibold`. Ngoài ra `#ay-toast-box, #ay-confirm-msg` bị ép dùng `Playfair Display`.

### 2.4. Chồng chéo luồng đăng nhập & Lệch đồng bộ UI/UX giữa `login.html` và `admin.html`
- **Files:** [login.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/login.html), [admin.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/admin.html), [anyen-ui.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-ui.js)
- **Chi tiết (đối chiếu thực tế giao diện 2 trang):**
  - **Chồng chéo vai trò (Role Confusion):** `login.html` đang gộp cả 3 tài khoản nội bộ (`Quản lý`, 2 `Nhân viên`) vào nhóm *"Dùng nhanh 4 tài khoản mẫu"* và đặt bảng giới thiệu 3 vai trò ở chân cột trái, khiến `admin.html` (*Cổng Điều Hành Sảnh & Bếp*) bị trùng lặp mục đích sử dụng.
  - **Lẫn lộn điều hướng header ở `admin.html`:** Trang cổng nội bộ `admin.html` vẫn render nguyên thanh menu của khách hàng phía trên (*"Đặt bàn & Thực đơn"*, *"Lịch hẹn của tôi"*), làm sai ngữ cảnh người dùng nội bộ.
  - **Lệch thông tin & hành vi trên thẻ tài khoản mẫu:** Cùng một danh sách tài khoản nhân sự nhưng `login.html` hiển thị đầy đủ chức danh (*"Quản lý sảnh An Yên"*, *"Thu ngân & Điều phối"*, *"Lễ tân trưởng ca"*) kèm nút **"Vào ngay →"** để đăng nhập trực tiếp; trong khi `admin.html` bỏ trống chức danh (chỉ hiện email) và click vào thẻ chỉ điền sẵn dữ liệu lên form phía trên.
  - **Mất cân đối bố cục & dùng chung ảnh sai ngữ cảnh:** Cột phải của `login.html` bị kéo quá dài (do gộp form + 4 tài khoản mẫu + danh sách hội viên DB + nút xuất SQL) tạo khoảng trống thừa lớn ở cột trái, trái ngược với bố cục gọn 1 màn hình của `admin.html`. Đồng thời cả hai trang dùng chung một hình 3D sảnh ăn nhưng `admin.html` lại gán cho tiêu đề *"Cổng Điều Hành Sảnh & Bếp"*.
- **Hướng khắc phục đề xuất:** Tách bạch rạch ròi 2 luồng — `login.html` chỉ phục vụ **Khách hàng** (chỉ giữ tài khoản mẫu của khách + thêm link nhỏ *"Đăng nhập cổng nội bộ →"* sang `admin.html`); `admin.html` chỉ phục vụ **Nội bộ** (gỡ menu đặt bàn của khách trên header, đồng bộ component thẻ tài khoản có đủ chức danh và hành vi click nhất quán).

---

## 3. Code chết, CSS chồng lớp & Di tích các bản cũ trong `index.html`

- **9 tầng CSS lịch sử chồng lên nhau trong `<style>`** ([index.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/index.html#L15-L258)):
  - Dòng 9: `.list{display:none}` rồi ngay sau đó trên cùng 1 dòng lại viết `.list{display:grid;...}`.
  - Dòng 10: CSS của CSS-3D cube cũ (`.square`, `.cube`, `.cube-controls`, `.call`, `.c1`–`.c4`) vẫn nằm nguyên dù đã thay bằng `<model-viewer>`.
  - Dòng 16–78: Toàn bộ CSS của 3 đời loader cũ (mảnh giấy `.shard`/`.s1`–`.s4`, chòm sao `.star-map`/`.constellation-line`/`.stars`, chữ nét cọ `.loader-mark`/`.wordmark`) — không có phần tử nào trong HTML.
  - Dòng 120–220: Toàn bộ CSS của loader hố đen + nuốt ngọc (`.loader-vortex`, `.loader-fragment`, `.loader-blackhole`, `.loader-pearl`, `.dragon-pearl`, `.dragon-anchor`, `.guardian-aura`, `.fluid-defs`, `filter:url(#waterWarp)` và hàng loạt `@keyframes`) — không còn tồn tại trong DOM hay JS.
  - Dòng 254–258: Phải dùng `!important` để tắt `animation` và `cursor:grab` của `.dragon3d` và ghì lại vị trí `.beast-wrap` / `.beast-label` vì các lớp CSS cũ ở dòng 8, 79, 80, 118, 120, 178 liên tục ghi đè nhau.
  - Dòng 247–249 & 602: `.kv-skip` và `skip()` vẫn còn, nhưng nút `<button class="kv-skip" id="skip">` trong HTML dòng 375 đã bị xóa mất (so với `HEAD` v15), khiến người dùng vào lần đầu không có nút bỏ qua intro.
- **Script chết 100% ở dòng 636** ([index.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/index.html#L636)):
  - Cả đoạn IIFE điều khiển `cubeObject`, `cubeViewport`, `zoomIn`, `zoomOut`, `resetCube` vẫn chạy và thoát ngay ở `if(!cube||!view)return;` vì các ID đó không còn tồn tại.
- **`scroll-snap-align` mồ côi:** Dòng 6 vẫn giữ `.screen{scroll-snap-align:start}`, nhưng `scroll-snap-type:y proximity` trên `html` (dòng 4) đã bị xóa bỏ khi nâng cấp từ v15.
- **Hàm nội bộ không dùng:** `KVCore._mk` (dòng 438) tham chiếu thuộc tính không tồn tại trên `KVCore`; `window.MusicPlayer` (dòng 988) gán ra global nhưng không đâu gọi.

---

## 4. Các vấn đề chi tiết theo từng trang & module

### 4.1. [index.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/index.html)
- **Header trên mobile ẩn mất link Đăng nhập:** Ở `@media(max-width:600px)` (dòng 14), `.links{display:none}` ẩn toàn bộ link giữa (`#space`, `dat-ban.html`, `login.html`), chỉ còn lại nút `Giữ chỗ ↗` — người dùng mobile không có nút đăng nhập trên thanh header.
- **Parallax tilt trên rồng còn chạy nửa vời:** Chú thích dòng 254 nói *"dragon stays put"*, nhưng listener `pointermove` trên `.beast-wrap` (dòng 636) và `transform: perspective(900px) rotateX(var(--tilt-x))...` trên `.beast` (dòng 80) vẫn kích hoạt nghiêng mô hình khi rê chuột.
- **Animation rồng lệch với attribute & lặp vô hạn:** Thẻ `<model-viewer id="dragonMascot">` (dòng 379) khai báo `animation-name="AnYen_Guardian_Idle"` (4.0s), nhưng vừa hiện ra `playRoar()` (dòng 552–556) chuyển sang `AnYen_Roar` (3.4s) rồi chuyển sang `AnYen_Life` (12.0s) và cài `setInterval(..., 9500)` gầm lại mãi mỗi 9.5 giây. Nếu `setTimeout(back, 3900)` chạy trước sự kiện `finished` (hoặc tab bị lag), listener `{once:true}` cũ sẽ không tự gỡ và bị dồn khi lặp.
- **Loader `fastReturn` & race condition nhỏ:**
  - `fastReturn` (dòng 618–619) không gán `bt = true`; nếu máy lag >2 giây trước khi `finalize()` chạy, `frame()` vẫn có thể kích hoạt `breakthrough()`. Nếu truy cập `index.html#space` (link từ `login.html`), `root.style.overflow="hidden"` khóa cuộn trong 880ms đầu khi loader mờ dần.
  - Dòng 626: `pctWrap.classList.add("g"); setTimeout(..., 130)` không `clearTimeout` cũ nên các bước % liên tiếp làm chớp tắt class `.g` lệch nhịp.
- **3D nhà hàng & Hotspots (`#restaurantModel`):**
  - Hiệu ứng mở khung 3D (dòng 647–650) dùng mẹo `mv.cameraOrbit="15deg 52deg 135%"` rồi `setTimeout(..., 80)` về `"35deg 66deg 108%"` để kích hoạt chuyển động camera.
  - `updateHotspotOcclusion()` (dòng 677–689) ẩn hotspot bằng dải góc cố định `data-vis-min` / `data-vis-max` (3 điểm `counter`, `sanh`, `vip` cùng dùng chung `-92..70`). Khi bấm **"⟳ Tự xoay"**, quá nửa vòng xoay (~198°/360°) toàn bộ hotspot biến mất dù đây là mô hình cắt lớp nhìn được từ trên xuống.
  - Nút `"Đặt khu vực này ↗"` trong `#hsCard` (dòng 391) chỉ trỏ về `dat-ban.html` chung chung, không truyền tham số khu vực đang xem.
- **Preview vận hành `#opsPreview` & Form `#bookform`:**
  - HTML tĩnh (dòng 398) vẫn giữ số liệu giả cũ (`Bàn 01 · Trống`, `24`, `08 / 16`...) chỉ được ghi đè sau khi `hydrateOpsPreview()` chạy; lúc mạng chậm hoặc JS chưa tải sẽ lộ dữ liệu lệch (16 bàn thay vì 10 bàn).
  - `hydrateOpsPreview()` (dòng 1029–1045): bảng `"Điều phối hôm nay"` lấy 4 hóa đơn mới nhất của **mọi ngày** (kể cả đơn đã hủy hoặc ngày hôm qua như `#5`) nhưng không hiển thị cột ngày; sơ đồ khu vực chỉ cắt 6/10 bàn đầu (`tables.slice(0, 6)`) và tô cam cả bàn `'Bảo trì'` nếu có; `"Khách dự kiến"` ghi cứng `"Đang cập nhật"`.
  - `#bookform` (dòng 397): chỉ có khung giờ `18:00–20:00` và `2–6 khách` (khác với `dat-ban.html` có trưa + tối và `2–10 khách`). Đặt xong, link `"Xem lịch hẹn & chọn món trước ↗"` dẫn sang `dat-ban.html#mine` (dòng 1063) nhưng **không truyền SĐT qua URL**, nên khách vãng lai bấm sang lại thấy màn hình trống yêu cầu nhập lại SĐT (và tab `#mine` cũng không cho chọn thêm món vào đơn vừa tạo).
- **Phụ thuộc CDN ngoài:** `index.html` phụ thuộc `ajax.googleapis.com` (`model-viewer` 4.4.0), `cdnjs.cloudflare.com` (`gsap` 3.12.5) và `fonts.googleapis.com`; các trang portal phụ thuộc thêm `cdn.tailwindcss.com`. Mở offline hoàn toàn sẽ mất toàn bộ giao diện Tailwind ở các trang portal và mất khối 3D ở `index.html`.

### 4.2. [anyen-db.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-db.js)
- **Lệch chuẩn hóa SĐT:** `isValidPhone` (dòng 265–268) chấp nhận dấu `.`, `-`, `( )`, `+84`, `84`; nhưng chỗ tìm trùng khách hàng trong `createReservation` (dòng 1192) chỉ `.replace(/\s+/g, '')` → nhập `0912.345.678` (trùng SĐT khách seed `Lê Hoàng Nam` `0912345678`) sẽ tạo ra một bản ghi `KHACH_HANG` trùng mới thay vì nhận ra khách cũ.
- **Khách đã đăng nhập bị bỏ qua tên/SĐT nhập mới:** `let khachHang = ctx.khachHang;` (dòng 1182) ưu tiên lấy hồ sơ tài khoản đang đăng nhập trước cả `payload.so_dien_thoai` / `payload.ho_ten`, nên khách hàng đặt hộ bạn với SĐT khác vẫn bị gắn tên/SĐT của chính mình.
- **`createReservation` không kiểm tra món còn phục vụ & ngày xác nhận walk-in:**
  - Dòng 1214–1231: không kiểm tra `mon.con_phuc_vu === true`, nên vẫn đặt được món đã tạm ngưng; `parseInt` chấp nhận số thực (`1.5` → `1`); nếu `mon_an_id` không tồn tại thì âm thầm bỏ qua.
  - Dòng 1247: lưu nguyên `ma_voucher` kể cả khi mã không hợp lệ (ví dụ `'INVALID'`).
  - Dòng 1253: khi nhân viên tạo đơn trực tiếp với `trang_thai: 'Đang phục vụ'` (khách vào bàn ngay), `ngay_xac_nhan` bị để `null` (trái với `transitionInvoiceStatus` dòng 948 tự điền `ngay_xac_nhan`).
- **`recalculateHoaDonTotals` không xóa `tien_giam` khi gỡ voucher:** Dòng 838–843 chỉ cập nhật `tienGiam` khi `cleanCode && VOUCHERS[cleanCode]` đúng; nếu xóa `ma_voucher = ''` hoặc nhập mã sai mà không tự gán `hd.tien_giam = 0` bên ngoài thì tiền giảm cũ vẫn dính lại trên hóa đơn.
- **`addOrUpdateOrderItem` không chặn số lượng lẻ/âm khi set trực tiếp:** Dòng 1007, 1016 chấp nhận số lượng `1.5` tạo số tiền lẻ.
- **`registerCustomer` vs `login` lệch `.trim()` mật khẩu:** `registerCustomer` (dòng 656) `.trim()` mật khẩu trước khi lưu, còn `login` (dòng 631) giữ nguyên khoảng trắng → đăng ký lỡ có dấu cách đầu/cuối vẫn tạo được nhưng đăng nhập lại với đúng chuỗi đã gõ sẽ báo sai mật khẩu.

### 4.3. [dat-ban.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/dat-ban.html) & [anyen-ui.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-ui.js)
- **Click "Lịch hẹn của tôi" trên thanh menu khi đang ở `dat-ban.html` không hoạt động:** [anyen-ui.js](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/src/js/anyen-ui.js#L129) trỏ tới `dat-ban.html#mine`. Khi đang ở `dat-ban.html`, trình duyệt chỉ đổi hash mà không reload trang, trong khi `dat-ban.html` chỉ kiểm tra `window.location.hash` một lần lúc `init()` (dòng 942) và **thiếu listener `hashchange`**.
- **Modal bàn bận (`openBusyTableModal`) nhiều kẽ hở (dòng 316–487):**
  - `findActiveInvoiceForTable` (dòng 316–324) chỉ sort theo `id` giảm dần, không ưu tiên trạng thái `'Đang phục vụ'` → nếu một bàn đang có khách ngồi (`#1`) và đồng thời có đơn `'Chờ xác nhận'` mới hơn (`#6`) cho hôm sau, modal sẽ lấy nhầm đơn `#6`.
  - `checkBusyTableOwner` và `renderMyBookings` (dòng 445, 453, 819–821) so sánh SĐT chỉ bỏ `\s+`, không chuẩn hóa dấu chấm/gạch ngang/`+84`.
  - `callStaffForTable` sửa thẳng `hd.ghi_chu` mà quên cập nhật `hd.ngay_cap_nhat`.
  - `addDishToActiveTable` cho phép gọi thêm món ngay cả khi đơn tìm được đang ở `'Chờ xác nhận'`.
- **Thiếu lựa chọn số khách lẻ:** `#res-guests` (dòng 91–97) chỉ có `2, 4, 6, 8, 10` — không chọn được 1, 3, 5, 7, 9 khách; khi đổi số khách mà không còn bàn lớn hơn trống (`handleGuestsChange`, dòng 308–311), `selectedBanId` vẫn giữ nguyên bàn nhỏ cũ.
- **Lịch sử đơn thiếu ngày:** Dòng 895 chỉ cắt `slice(11, 16)` (giờ:phút), không hiện ngày thay đổi trạng thái.

### 4.4. [login.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/login.html)
- **Nhúng mật khẩu thô vào chuỗi JS trong `onclick`:** Dòng 266 & 296 (cũng như [admin.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/admin.html#L483)) dùng `escapeHtml()` để nhét `email` và `mat_khau_ma_hoa` vào bên trong chuỗi `'...'` của `onclick="..."`. Trình duyệt giải mã entity `&#39;` thành `'` trước khi thực thi JS, nên nếu người dùng đăng ký mật khẩu có dấu nháy đơn `'` hoặc `\`, nút đăng nhập nhanh sẽ bị lỗi cú pháp JS.
- **`copyRegisteredSql()` xuất SQL sai dialect chuẩn & lẫn seed:** Dùng `N'...'` kiểu SQL Server nhưng truyền `1`/`0` (PostgreSQL không nhận boolean kiểu số) và xuất cả 2 tài khoản seed `#5`, `#6` như đã nêu ở mục 1.3.

### 4.5. [admin.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/admin.html)
- **Dashboard (`renderDashboardView`, dòng 1279–1439) sai ngữ nghĩa tiêu đề:**
  - Tiêu đề ghi *"Tổng quan hoạt động hôm nay"*, nhưng KPI **"Doanh thu"** (dòng 1299) cộng tất cả các ngày; **"Công suất bàn ăn"** (dòng 1309) đếm cả đơn đặt của ngày tương lai (do `BAN.trang_thai`); danh sách *"Đơn cần tiếp nhận & đang phục vụ"* (dòng 1390–1394) chỉ loại `'Đã hủy'` nên hiển thị cả đơn **`'Đã thanh toán'`**.
- **Sơ đồ bàn (`renderFloorMap`, dòng 651–685):** Mỗi bàn chỉ hiển thị tối đa 1 đơn (`tableActiveInvs[0]`) trên mọi ngày, làm ẩn các lượt đặt giờ khác/ngày khác của cùng bàn đó.
- **Modal tạo đơn mới (`openNewBookingModal`, dòng 1704–1725):** Nếu trước đó bấm từ một bàn trống (làm `#nb-status` chuyển thành `'Đang phục vụ'`), lần sau bấm nút `+ Nhận đặt bàn mới` chung (`preselectedBanId = null`), dòng 1718 không có nhánh `else` đặt lại `#nb-status` (và `#nb-guests` cũng không được reset).
- **Drawer thanh toán (`drawerCheckoutOrder`, dòng 1159–1187):** Nếu nhân viên đang mở chế độ chọn món tạm (`stagedAddCart` có món chưa bấm `"Xác nhận thêm"`) rồi bấm thẳng `"Thanh toán & Chốt đơn"`, hệ thống chốt hóa đơn luôn mà không cảnh báo món đang chọn dở.
- **Form CRUD 11 bảng (`openEntityModal` / `handleEntityFormSubmit`, dòng 1758–1951) thiếu kiểm tra ràng buộc:**
  - **Số lượng âm ở `CHI_TIET_HOA_DON`:** Dòng 1905 & 1932 không kiểm tra `so_luong >= 1` hay số nguyên → nhập `-2` sẽ tạo thành tiền và tổng hóa đơn **âm**.
  - **Tạo mới `HOA_DON` bỏ qua nghiệp vụ:** Không kiểm tra trùng giờ, sức chứa, không đồng bộ `BAN.trang_thai`, không ghi `LICH_SU_HOA_DON`.
  - **Sửa `HOA_DON` nhiều lỗi nhỏ:** Nếu chuyển trạng thái không hợp lệ, dòng 1914 hiện toast lỗi nhưng dòng 1922 ngay sau đó lại hiện toast xanh `"Đã cập nhật Hóa đơn / Đặt bàn"` (2 toast trái ngược nhau); đổi `ban_id` không cập nhật lại trạng thái bàn cũ và bàn mới; xóa `ma_voucher` không reset `tien_giam`.
  - **Quản lý có thể tự khóa chính mình:** `toggleAccountLock` (dòng 1604) chặn tự khóa tài khoản đang đăng nhập, nhưng vào modal sửa `TAI_KHOAN` (dòng 1591) bỏ tick `dang_hoat_dong` thì vẫn tự khóa được, và ô `mat_khau_ma_hoa` hiện dạng `type="text"` công khai.
  - **Thiếu validate khác:** Không validate email/SĐT/`gia >= 0`/`suc_chua >= 1`; field `date` tùy chọn (như `ngay_vao_lam`) nếu đang rỗng sẽ tự bị điền ngày hôm nay khi mở form sửa (dòng 1816); `recordId` không tìm thấy (`idx === -1`) vẫn báo toast `"Đã cập nhật"`; trong 11 bảng, xóa `HOA_DON` luôn bị chặn bởi khóa ngoại `LICH_SU_HOA_DON` nếu không xóa từng dòng log trước.
- **Trạng thái UI khi đăng xuất & điều hướng:**
  - Callback đăng xuất (dòng 521–526) không reset `ordersStatusFilter`, `activeAdvTable` hay các ô tìm kiếm `#orders-search`, `#cust-search`, `#adv-search`.
  - Bấm nút *"Quản lý bảng dữ liệu (11 bảng)"* (`#nav-btn-advanced`, dòng 103) không đánh dấu active lên nút đó.

### 4.6. [quan-ly.html](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/quan-ly.html)
- File chuyển hướng 12 dòng sang `admin.html`; thẻ `<body>` (dòng 9) khai báo `'Source Sans Pro','Source Sans 3'` nhưng không nhúng link Google Fonts nên dùng font fallback hệ thống.

---

## 5. Script 3D Blender, Tài liệu & Vệ sinh kho mã nguồn

### 5.1. Script Blender [create_restaurant_model.py](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/3d-source/scripts/create_restaurant_model.py)
- **Dòng 9:** Hardcode `OUT = Path(r"D:\AnYen-Reservation-Concept")` — không khớp với thư mục hiện tại và không tách output vào `3d-source/blender/`, `assets/models/`, `assets/images/` như cấu trúc repo (trái với chú thích dòng 2 *"saves .blend, .glb and a PNG render beside this file"*).
- **Dòng 177 vs dòng 1:** Chú thích ghi `# Blender 3.6+ script`, nhưng `scene.view_settings.view_transform = "AgX"` chỉ có từ **Blender 4.0** (chạy trên Blender 3.6 sẽ ném `TypeError`).
- **Dọn dẹp nhỏ:** Vòng lặp rỗng `for datablocks in ...: pass` (dòng 15–17); lặp lại mảng tọa độ 4 bàn thủ công (dòng 122 thay vì dùng biến `table_positions` đã tạo ở dòng 105); hàm `sphere()` (dòng 69–76) không gọi `transform_apply(scale=True)` nên trong `restaurant-cube.glb` các node lá cây vẫn giữ `scale: [0.19, 0.22, 0.15]`.

### 5.2. Tài liệu [README.md](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/README.md) lỗi thời ở nhiều mục
- Dòng 3, 39, 198, 264 vẫn mô tả là *"tất cả trong một file HTML duy nhất"* và mở trực tiếp không cần server (thực tế đã tách 5 file HTML + `src/` + `music/playlist.json` cần HTTP + phụ thuộc CDN).
- Dòng 89–120 mô tả **loader blackhole / nuốt ngọc đã bị xóa**, không phải loader `KVCore` hiện tại.
- Dòng 125 & 206 chỉ nhắc `AnYen_Guardian_Idle`, thiếu `AnYen_Roar` và `AnYen_Life` đang dùng thực tế trong GLB.
- Dòng 148–165 ghi số liệu dashboard tĩnh cũ (`244` [trong v15 cũ thực ra là `24`], `08 / 16`, `50%`, `56`, `16 bàn`) trong khi thực tế có `10 bàn` lấy động từ `AnyenDB`.
- Dòng 184 vẫn ghi `scroll-snap-type: y proximity` (đã xóa khỏi `index.html`).
- Dòng 252–259 thiếu bộ font chủ đạo mới (`Bangers`, `Playfair Display`, `Source Sans 3`).
- Dòng 67–78 thiếu `index.v15-before-v19-upgrade.html` và chưa liệt kê `login.html`, `dat-ban.html`, `admin.html`, `quan-ly.html`, `music/`, `UPGRADE-NOTES.txt`.

### 5.3. Cấu trúc thư mục, Git & IDE
- **Phình dung lượng lưu trữ (~153 MB):** `archive/html-versions/` chứa 11 bản HTML snapshot (~143 MB, trong đó 10 bản ~13.9 MB nhúng GLB rồng cũ chưa tối ưu), cộng thêm `archive/old-models/guardian-dragon.glb` (10 MB) — đều đang được Git theo dõi.
- **File auto-backup trong Git:** `3d-source/blender/restaurant-cube.blend1` (file backup tự động của Blender) đang được commit trong Git (`690db1f`).
- **6 thư mục rỗng:** `tools/`, `src/components/`, `assets/audio/`, `assets/fonts/`, `assets/textures/`, `music/covers/` hiện không có file nào.
- **Thư mục `.idea/`:** Cấu hình module dạng Java `JAVA_MODULE` với `JDK_21` ([misc.xml](file:///C:/Users/New/Downloads/AnYen-Reservation-Concept_Copy_01-fixed/AnYen-Reservation-Concept%20Copy%2001/.idea/misc.xml)) dù đây là dự án Web/Python; file `workspace.xml` đang nằm trong thư mục (đã ignore bởi `.gitignore`).
- **Trạng thái Git chưa commit:** Hiện tại trong thư mục đang có `README.md`, `index.html` ở trạng thái modified chưa commit và toàn bộ các file/thư mục mới (`UPGRADE-NOTES.txt`, `admin.html`, `dat-ban.html`, `login.html`, `quan-ly.html`, `music/`, `src/`, `index.v15-before-v19-upgrade.html`) đều đang là untracked.
