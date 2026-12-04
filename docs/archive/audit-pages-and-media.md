# Báo cáo Kiểm tra Chuyên sâu: Giao diện, Nghiệp vụ & Media

- **Ngày kiểm tra:** 2026-12-02
- **Quy trình áp dụng:** [audit.md](../../.agent/workflows/audit.md)
- **Đối chiếu chéo:** Tầng dữ liệu & UI dùng chung ở Lượt 1 ([anyen-db.js](../../frontend/src/js/data/anyen-db.js), [anyen-ui.js](../../frontend/src/js/ui/anyen-ui.js), [audit-core-db-ui-tests.md](./audit-core-db-ui-tests.md))
- **Phạm vi kiểm tra:**
  - Trang quản trị & điều hành: [admin.js](../../frontend/src/js/pages/admin.js), [admin.html](../../admin.html)
  - Trang đặt bàn & lịch hẹn: [booking.js](../../frontend/src/js/pages/booking.js), [dat-ban.html](../../dat-ban.html)
  - Trang đăng nhập & hội viên: [login.js](../../frontend/src/js/pages/login.js) (đối chiếu cùng [login.html](../../login.html))
  - Trình phát nhạc & 3D: [anyen-music.js](../../frontend/src/js/media/anyen-music.js) (đối chiếu [anyen-music.css](../../frontend/src/css/anyen-music.css)), [anyen-models.js](../../frontend/src/js/media/anyen-models.js) (đối chiếu [index.html](../../index.html), [file-preview.js](../../assets/models/file-preview.js))
- **Trạng thái:** Chỉ kiểm toán và xuất báo cáo, chưa chỉnh sửa mã nguồn.

---

## 1. Lỗi & Sai sót (Bugs & Edge Cases)

### `frontend/src/js/pages/admin.js` & `admin.html`
- **Vượt rào khóa hóa đơn đã thanh toán / đã hủy ngay trong `handleEntityFormSubmit` (`admin.js` `L1652-L1702`):**
  - **Sửa `HOA_DON` đã chốt (`L1684-L1697`):** Vòng kiểm tra `AnyenDB.transitionInvoiceStatus` chỉ chạy khi `oldSt !== payload.trang_thai` (`L1687`). Nếu Quản lý sửa một hóa đơn `'Đã thanh toán'` hoặc `'Đã hủy'` và giữ nguyên trạng thái, `L1686` vẫn cho phép ghi đè `so_nguoi`, `ngay_dat`, `gio_den`, `ban_id`, `khach_hang_id`, `phuong_thuc`, `tien_giam`... lên hóa đơn đã khóa.
  - **Sai lệch tính điểm thưởng khi đổi sang `'Đã thanh toán'` qua Form CRUD (`L1686-L1697`):** `L1686` ghi đè `rows[idx]` bằng giá trị `payload` (gồm cả `tong_thanh_toan` nhập tay trên form) **trước** khi gọi `transitionInvoiceStatus` (`L1689`) và chỉ gọi `recalculateHoaDonTotals` sau đó ở `L1697`. Nếu Quản lý gõ sai `tong_thanh_toan` trên form khi chuyển trạng thái thanh toán, điểm thưởng của khách sẽ bị tính theo con số sai đó.
  - **Sửa/xóa gián tiếp `CHI_TIET_HOA_DON` của hóa đơn đã chốt (`L1652-L1659`):** Khi sửa dòng `CHI_TIET_HOA_DON` qua View 7, `admin.js` không kiểm tra trạng thái `HOA_DON` gốc có phải `'Đã thanh toán'` / `'Đã hủy'` hay không (trái với `AnyenDB.addOrUpdateOrderItem` vốn chặn sửa món trên đơn đã chốt).
- **Lệch pha giữa Sơ đồ Bàn (`admin.js` `L274-L298`) và Tầng dữ liệu (`anyen-db.js` `L1046-L1067`):**
  - `renderFloorMap` lọc `tableActiveInvs` lấy mọi đơn chưa đóng của **tất cả các ngày** (gồm cả ngày mai/tuần sau), nhưng badge trạng thái trên thẻ bàn (`L298`) lại lấy từ `tb.trang_thai` (vốn chỉ do `syncTableStatusFromInvoices` tính theo **riêng `today`**). Hậu quả: bàn có đơn đặt ngày mai hiển thị badge `"Trống"` màu xanh lá nhưng ngay bên dưới hiện tên khách và nút `"Mở đơn #..."`.
- **Progress Stepper thiếu bước `'Đã xác nhận'` (`admin.js` `L553`, `L609-L619`):**
  - Mảng `steps` chỉ có `['Chờ xác nhận', 'Đang phục vụ', 'Đã thanh toán']`. Khi mở drawer của đơn ở trạng thái `'Đã xác nhận'`, `st === hd.trang_thai` không khớp phần tử nào nên toàn bộ stepper bị tắt tối màu.
- **Đứt gãy tính năng quản lý Voucher giữa CRUD và Drawer (`admin.js` `L597-L767`, `L1680-L1683`):**
  - `handleEntityFormSubmit` (`L1681`) chặn sửa `ma_voucher` với thông báo `"Hãy quản lý ưu đãi trong phiếu thanh toán của đúng hội viên."`, nhưng trong Drawer chi tiết hóa đơn (`renderInvoiceDrawerBody`) **không hề có giao diện gọi `AnyenDB.applyInvoiceVoucher`**. Nhân viên không có cách nào để áp/gỡ voucher cho hóa đơn đang mở trên UI.
- **Lỗi đồng bộ & kiểm tra dữ liệu khi tạo/sửa:**
  - `openNewBookingModal` (`admin.js` `L1360`) chỉ lọc `b.trang_thai !== 'Bảo trì'`, không lọc các bàn thuộc `KHU_VUC` đang ngưng phục vụ (`con_phuc_vu === false`), khiến nhân viên có thể chọn bàn rồi bị `AnyenDB.createReservation` (`L1418`) báo lỗi khi bấm tạo.
  - `drawerUpdatePayment` (`admin.js` `L839-L848`) ghi trực tiếp vào `hd.phuong_thuc` và gọi `AnyenDB.saveDB()` thay vì đi qua `AnyenDB.transitionInvoiceStatus` -> bỏ qua validation `PAYMENT_METHODS` ở tầng DB.
  - `confirmAdjustExistingDish` / `confirmRemoveExistingDish` (`L488-L526`) không kiểm tra `openDrawerHoaDonId` còn hợp lệ trước khi chạy `onConfirm`.
  - `handleEntityFormSubmit` (`L1674`) không kiểm tra định dạng `ngay_dat`/`gio_den` trước khi gọi `findTableConflict`; nếu admin sửa `BAN.trang_thai` (`L1703`) không gọi `syncTableStatusFromInvoices`.
  - `admin.js` không lắng nghe `window.addEventListener('storage', ...)` nên dữ liệu điều hành không tự cập nhật khi khách đặt/hủy ở tab khác.
  - Trong `admin.html` (`L128-L130`), chú giải màu của `'Đã xác nhận'` và `'Đang phục vụ'` dùng chung class `ay-badge-rose` (khớp với bug trong `anyen-ui.js`), gây khó phân biệt trực quan.

### `frontend/src/js/pages/booking.js` & `dat-ban.html`
- **Lỗi nghiêm trọng ở luồng "Tra cứu lịch hẹn bằng số điện thoại" (`booking.js` `L606-L611`, `L635-L640`, `L694-L698`):**
  - Khi người dùng chưa đăng nhập bấm `"Tra cứu"` (`lookupByPhone`), `L695` gán `bookingCodeQuery = ''`. Nếu khách tra cứu trên trình duyệt/thiết bị khác (không có `localStorage` key `anyen.receipt.<ma_dat_ban>` của `BookingReceipt`), điều kiện `L638` sẽ **ẩn toàn bộ tên bàn, món đã đặt, tổng tiền, tiến trình và nút Hủy đặt bàn**, chỉ render một dòng ngày/giờ và badge trạng thái (`L639`) — làm hỏng hoàn toàn chức năng tra cứu đa thiết bị.
  - Khi truy cập từ link có `?code=AY-...#mine` (`L739-L740`) trên thiết bị chưa lưu `BookingReceipt`, `phoneParam` thành `''` nên không tra ra đơn; đồng thời `L608` so sánh `h.ma_dat_ban === bookingCodeQuery` phân biệt hoa/thường và dấu gạch ngang (khác với `AnyenDB.lookupBooking`).
- **Lỗi chọn bàn nhỏ hơn số khách & giỏ món bị tạm ngưng:**
  - Trên UI Bước 2 (`booking.js` `L283-L296`), người dùng vẫn bấm chọn được bàn có `suc_chua < slot.guests` và chỉ thấy dòng chữ lưu ý nhỏ (`L295`, `L421`); đến khi điền xong form và bấm đặt mới bị `AnyenDB.createReservation` (`L1421`) từ chối.
  - Nếu món ăn trong `cart` bị Admin tắt `con_phuc_vu = false` ở tab khác, `renderPreorderDishes()` (`L356`) ẩn món khỏi danh sách chọn, nhưng `updateSummary()` (`L433`) vẫn tính tiền món đó trong giỏ cho tới lúc submit mới báo lỗi.
- **Lỗi xung đột ngày giờ hôm nay & hash route (`dat-ban.html` `L71-L84`, `booking.js` `L719-L735`, `L746`):**
  - `<input id="res-date">` (`dat-ban.html` `L71`) thiếu thuộc tính `min` cho ngày hiện tại; `<select id="res-time">` mặc định chọn `'18:30'` kể cả khi đã quá `18:30` trong ngày hôm nay (sơ đồ bàn vẫn hiển thị `"Còn bàn"`, chỉ báo lỗi khi bấm submit).
  - Trong `applyHashRoute` (`booking.js` `L719-L731`), code xử lý `#mine` và `#menu`, trong khi [index.html](../../index.html#L27) lại điều hướng tới `dat-ban.html#step-menu` — dễ bị lệch vị trí cuộn khi `renderPreorderDishes()` làm thay đổi chiều cao trang.
  - Listener `storage` (`booking.js` `L734`) gọi `renderMyBookings()` vô điều kiện ngay cả khi `#panel-mine` đang ẩn hoặc người dùng đang gõ dở SĐT vào `#lookup-phone-input` (ghi đè toàn bộ `#mine-header-card`, xóa sạch chữ đang gõ).
  - `updateSummary()` (`L461-L462`) tự động bỏ chọn voucher đang chọn khi giỏ giảm xuống dưới `minOrder`, làm nhánh thông báo lỗi `#voucher-feedback` (`L474-L475`) không bao giờ hiển thị qua `<select>`.

### `frontend/src/js/pages/login.js`
- **Bỏ qua tham số `?next=` đối với Khách hàng (`login.js` `L1-L9`):** `getRedirectTarget('CUSTOMER')` luôn trả `'dat-ban.html'`, bỏ qua cả trường hợp hợp lệ như `?next=dat-ban.html#mine`.
- **Lỗi ở `copyRegisteredSql` (`login.js` `L131-L153`):**
  - Xuất `INSERT INTO TAI_KHOAN (id, ...)` và `KHACH_HANG (id, ...)` cho SQL Server mà thiếu `SET IDENTITY_INSERT ... ON` (sẽ lỗi nếu PK là `IDENTITY`), không xử lý giá trị `NULL` cho `so_dien_thoai`, và thiếu `N'...'` cho chuỗi số/ngày nhất quán.
- **Sai lệch ràng buộc SĐT giữa HTML và JS:** `login.html` (`L130`) đặt `required` cho `#reg-phone`, trong khi `AnyenDB.registerCustomer` (`anyen-db.js` `L794`) cho phép `so_dien_thoai` rỗng.
- **Thiếu đồng bộ đa tab:** Không lắng nghe sự kiện `storage`, nên banner phiên đăng nhập và danh sách tài khoản mới không tự cập nhật khi tab khác đăng nhập/đăng xuất.

### `frontend/src/js/media/anyen-music.js`
- **Kéo thả file nhạc khi trình phát đang thu gọn (`L1386-L1405`):** `dragenter` gọi `setPanel(true)` nhưng quên gọi `setDockOpen(true)`. Nếu người dùng chưa bấm mở nút FAB, trình phát vẫn ẩn (`opacity: 0; pointer-events: none`), kéo thả file trên bất kỳ đâu của trang web vẫn âm thầm thêm nhạc vào trình phát ẩn. Thêm nữa, `dragleave` (`L1395`) không kiểm tra `hasFiles(e)`.
- **Lỗi cướp sự kiện click toàn trang sau `NotAllowedError` (`L1090-L1098`):** Khi khôi phục phát nhạc lúc load trang bị trình duyệt chặn autoplay, `play()` gắn `resumeOnClick` lên toàn `document` ở phase capture (`pointerdown` / `keydown`). Bất kỳ cú click đầu tiên nào vào nút đặt bàn/đóng modal đều làm nhạc bất ngờ phát lên (và không tự hủy listener nếu user bấm Play thủ công trước đó).
- **Rò rỉ `blob:` URL của ảnh bìa (`L761`, `L811`, `L1156`, `L1184`):** `removeAt` và `clearAll` chỉ `URL.revokeObjectURL(t.url)`, hoàn toàn không thu hồi `t.cover` khi `t.cover` là `blob:` URL được tạo từ `readCover` hoặc `coverOf`; `probe(t)` (`L894`) cũng tạo thêm một `blob:` URL riêng tách biệt với `t.url`.
- **Lỗi kiểm tra biên trong Binary Tag Parsers (`L596`, `L651-L744`):**
  - `parseFLAC` (`L660-L671`) không kiểm tra `q + 4 <= b.length`, không chặn đọc vượt giới hạn block `p + len`, và `str(b, s, e)` (`L596`) dùng `String.fromCharCode.apply(null, ...)` dễ tràn call stack nếu `e - s` lớn.
  - `findCovr` (`L695-L703`) đọc `q + ds` trước khi kiểm tra `ds < 8` hoặc `q + ds <= be`.
  - `readCover` (`L747`) chỉ cắt tối đa 2MB đầu của file; với FLAC/MP4 có ảnh bìa lớn hoặc `moov` nằm cuối file MP4 (có thể nằm sau >2MB hoặc atom `moov` > 24MB), `parseFLAC` có thể cắt cụt ảnh.
- **Lỗi logic `prev()`, `next(true)` và lưu trạng thái theo index (`L939-L955`, `L1123-L1144`, `L1613-L1623`):**
  - `prev()` khi bật `shuffle` chọn ngẫu nhiên kể cả trùng bài đang phát (`cur`), khác với `nextIndex`.
  - `next(true)` khi hết danh sách (`repeat === 0`) dừng ở bài cuối (`cur = n - 1`), không reset về đầu nên bấm Play lại sẽ phát lại bài cuối.
  - `anyen.musicState` lưu `cur` theo **chỉ số mảng** thay vì `track.id`: nếu thứ tự/số lượng bài thay đổi giữa các tab, `cur` trỏ nhầm bài.
- **Lỗi kích thước Canvas khi container đang ẩn/hẹp (`L1463`):** `Math.max(260, Math.floor(r.width || viz.clientWidth || 600))` fallback về `600px` nếu container chưa render kích thước, có thể vượt khung chứa trên màn hình hẹp nếu chưa kịp trigger `ResizeObserver`.

### `frontend/src/js/media/anyen-models.js`
- **Không xử lý lỗi khi load `file-preview.js` trên `file://` (`L8-L12`):** Thiếu `script.onerror` fallback về `attachModels(null)`; nếu `assets/models/file-preview.js` lỗi hoặc không tải được, `<model-viewer>` không có `src`, kẹt vĩnh viễn ở màn hình chờ và nút `#wakeDragon` bị vô hiệu hóa.
- **Gán `src = undefined` nếu thiếu key trong `AnyenFileModels` (`L5`):** `viewer.src = localSources ? localSources[path] : path` sẽ gán `undefined` nếu `localSources` thiếu một model mới, thay vì fallback `|| path`.
- **Phụ thuộc vị trí đặt script (`L3`):** Chạy ngay lúc parse DOM mà không kiểm tra `document.readyState === 'loading'`; nếu nhúng ở `<head>` sẽ không tìm thấy thẻ `model-viewer`.

---

## 2. Code chắp vá & Nợ kỹ thuật (Hacky Code & Tech Debt)

### `admin.js`, `booking.js`, `login.js`
- **Phá vỡ đóng gói tầng dữ liệu ở `admin.js` (`L1526-L1751`):** `handleEntityFormSubmit` tự chọc trực tiếp vào `store[modalTableName]`, tự kiểm tra `UK`, tự tính `thanh_tien`, tự gọi `saveDB()` (thậm chí trùng với `AnyenDB.addOrUpdateOrderItem`), dẫn đến bỏ sót ràng buộc nghiệp vụ của `AnyenDB`.
- **Dựng HTML bằng nối chuỗi & inline `onclick="..."` tràn lan (`admin.js`, `booking.js`, `login.js`):** Toàn bộ danh sách bàn, hóa đơn, giỏ hàng, modal và nút hành động đều render qua template literal lớn kèm inline `onclick="func(${id})"` phụ thuộc hàm toàn cục trên `window`, khó bảo trì và dễ phát sinh lỗi escape/XSS khi mở rộng.
- **Trùng lặp code (DRY violations):**
  - `booking.js`: `handleDateTimeChange()` (`L49-L59`) và `handleGuestsChange()` (`L61-L71`) giống nhau 100%.
  - `admin.js` (`L95-L108`) và `login.js` (`L155-L170`) lặp lại cùng pattern quick-login điền mật khẩu vào form và gọi `AnyenDB.login`.
  - `admin.js` vừa có `openNewBookingModal` (`L1351`) vừa có `openEntityModal('HOA_DON', null)` (`L1709`) cùng tạo `HOA_DON` với logic tách rời.
- **Trộn lẫn thuật ngữ kỹ thuật vào giao diện công khai (`login.js` `L131-L153`, `login.html` `L164-L168`):** Để nút `"Xuất SQL Server INSERT"` (lộ tên bảng `TAI_KHOAN`, `KHACH_HANG` và tên cột `mat_khau_ma_hoa`) ngay trên trang đăng nhập của khách hàng.
- **Hardcode cấu hình giao diện & CSS trong `admin.js` (`L15-L57`, `L176-L246`) và `admin.html` (`L397-L400`):** Danh sách 7 view (`['map', 'orders', ...]`) lặp lại ở nhiều nơi (`L176`, `L179`, `L220`, `L224`, `L1779-L1788`).

### `anyen-music.js` & `anyen-models.js`
- **File `anyen-music.js` quá lớn (1651 dòng) gộp đa trách nhiệm:** Trộn bộ vẽ canvas equaliser/slime (`MusCore`), IndexedDB wrapper (`DB`), parser nhị phân ID3/FLAC/MP4, Web Audio API graph, MediaSession và DOM controller trong một file.
- **Biến tối nghĩa kiểu code-golf (`anyen-music.js`):** Dùng tên biến 1–2 ký tự (`g`, `G`, `S`, `u`, `uT`, `ss`, `rr`, `ls`, `rs`, `b`, `q`, `p`, `f`, `c`, `r`, `mk`), trộn lẫn `var` (ES5) và `const`/`let` (ES6).
- **Hardcode bài fallback trùng lặp (`anyen-music.js` `L1584-L1593`):** Khai báo `BUNDLED_FB` trùng dữ liệu với `music/playlist.json`.
- **Bundle 3.27MB base64 cho `file://` (`anyen-models.js` + `assets/models/file-preview.js`):** Phải tải và giữ biến toàn cục `window.AnyenFileModels` cho luồng mở file trực tiếp.

---

## 3. Code thừa (Dead & Redundant Code)

### `admin.js` & `admin.html`
- **Biến lấy dữ liệu thừa không sử dụng:**
  - `const customers = AnyenDB.getVisibleRowsForTable('KHACH_HANG');` ở `renderFloorMap` (`admin.js` `L256`) và `renderOrdersView` (`admin.js` `L331`).
  - `const store = AnyenDB.getDB();` ở `renderAdvTabs` (`admin.js` `L1253`).
- **Ghi `localStorage` trùng lặp (`admin.js` `L1732-L1748`):** Khi thêm `CHI_TIET_HOA_DON` ở View 7, `AnyenDB.addOrUpdateOrderItem` đã gọi `saveDB()` (2 lần), xong `L1748` lại gọi `AnyenDB.saveDB()` lần thứ 3.
- **Nhánh điều kiện không thể đạt từ UI:**
  - Trong `openEntityModal` (`L1486-L1488`): liệt kê cả `tong_tien_goc`, `tien_giam`, `tong_thanh_toan` trong form CRUD `HOA_DON`, nhưng sau khi submit lại bị `recalculateHoaDonTotals` (`L1697`) ghi đè hoàn toàn!

### `booking.js` & `dat-ban.html`
- **Hàm trùng lặp 100%:** `handleDateTimeChange` (`L49-L59`) và `handleGuestsChange` (`L61-L71`) có thể gộp thành một hàm `handleSlotChange`.
- **Nhánh thông báo voucher không đạt ngưỡng gần như chết (`L474-L475`):** Vì `L461-L462` đã disable và bỏ chọn `<option>` ngay khi `subtotal < offer.minOrder`, nên `select.value` tự chuyển về `""` và người dùng hiếm khi thấy dòng feedback màu vàng `'Đơn tối thiểu ...'`.
- **Tham số thừa ở `AnyenDB.pickAvailableTable(slot.guests, null, ...)`:** Tham số thứ 2 luôn truyền `null` ở cả 4 chỗ gọi (`L54`, `L66`, `L115`, `L257`).

### `login.js`
- `AnyenUI.bindTopNavEvents()` gọi thừa trong callback đăng xuất (`L214`), vì sau khi `logout()` thì nút `#ay-nav-logout` không còn tồn tại trong HTML do `AnyenUI.renderTopNav('login')` trả ra.

### `anyen-music.js` & `anyen-models.js`
- **Hằng số, tham số và phương thức chết trong `MusCore` (`anyen-music.js`):**
  - 5 mảng màu `MINT`, `TEAL`, `CREAM`, `ORANGE`, `CRIMSON` (`L53-L57`) không được dùng ở đâu.
  - `Slime.prototype.add` (`L224-L226`) không được gọi ở đâu.
  - Tham số `t` trong `drawRail(g, G, t, alpha)` (`L107`) và `drawBars(g, G, bars, t, alpha)` (`L153`), tham số `x` trong `barColor(g, x, y0, y1, k)` (`L143`) không được sử dụng.
  - Export thừa `blobsAt`, `drawBars`, `drawRail` ở `L437-L439` không có caller ngoài `MusCore`.
- **Dọn ripple dư thừa (`L1437-L1438`):** `setTimeout(() => s.remove(), 900)` chạy trùng với `animationend`.

---

## 4. Thành phần còn thiếu (Missing Pieces)

### `admin.js` & `admin.html`
- Thiếu giao diện trong Drawer hóa đơn để nhân viên **chọn / gỡ voucher cho hội viên** (nối tới `AnyenDB.applyInvoiceVoucher`).
- Thiếu trình nghe sự kiện `storage` để tự đồng bộ Sơ đồ Bàn, Đơn hàng và Phiên đăng nhập giữa các tab.
- Thiếu bẫy phím `Escape` / click backdrop để đóng `#invoice-drawer`, `#new-booking-modal`, `#form-modal` trong `admin.html` và quản lý focus (a11y).
- Thiếu phân trang hoặc giới hạn hiển thị khi danh sách `HOA_DON` / `LICH_SU_HOA_DON` ở View 2 và View 7 tăng lớn.

### `booking.js` & `dat-ban.html`
- Thiếu `min` (ngày hôm nay) trên `<input id="res-date">` và lọc/vô hiệu hóa các khung giờ đã qua của ngày hôm nay trong `<select id="res-time">`.
- Thiếu bước xác thực kèm `ma_dat_ban` cho khách vãng lai (đồng bộ cho cả tra cứu ở Tab 2 và thao tác tại bàn ở `openBusyTableModal`).
- Thiếu kiểm tra/lọc `cart` khi món ăn bị chuyển sang `con_phuc_vu = false` trong lúc tab đang mở.
- Thiếu `Escape` / click backdrop để đóng `#booking-success-modal` và `#table-busy-modal`, cũng như cập nhật `window.location.hash` khi chuyển qua lại giữa 2 tab `reserve` / `mine`.

### `login.js`
- Thiếu validation đồng bộ khoảng trắng / SĐT ở phía client trước khi gọi `AnyenDB` và thiếu nút chặn double-submit khi đang chuyển trang (`setTimeout`).
- Thiếu `storage` listener để đồng bộ trạng thái đăng nhập đa tab.

### `anyen-music.js` & `anyen-models.js`
- **`anyen-music.js`:** Thiếu cơ chế dừng hẳn vòng `requestAnimationFrame` khi tạm dừng nhạc; thiếu kiểm tra dung lượng/khả năng giải mã audio thực tế trước khi lưu vào IndexedDB; thiếu thu hồi `URL.revokeObjectURL(t.cover)`; thiếu `AbortController`/timeout cho `fetch` và kiểm tra schema `playlist.json`; thiếu `storage` listener đồng bộ state giữa các tab.
- **`anyen-models.js`:** Thiếu `script.onerror` fallback, thiếu `DOMContentLoaded` check và thiếu giải phóng `window.AnyenFileModels` sau khi gắn xong model.

---

## 5. Bảo mật & Hiệu năng (Security & Performance)

### Bảo mật (Security)
1. **[Nghiêm trọng] Lộ mật khẩu & dữ liệu nhạy cảm trên DOM / Clipboard / Console (`admin.js` `L99-L100`, `login.js` `L131-L160`, `login.html` `L160-L171`):**
   - `gateQuickLoginById` và `quickLoginById` gán thẳng `acc.mat_khau_ma_hoa` vào `<input>` (trên `login.html` có nút `"Hiện"` để đọc plain-text).
   - `copyRegisteredSql` đặt ngay trên trang đăng nhập công khai, xuất nguyên `acc.mat_khau_ma_hoa` và cấu trúc CSDL nội bộ ra clipboard và `console.log`.
2. **[Nghiêm trọng] Bỏ qua khóa hóa đơn đã chốt & RBAC từ Form CRUD (`admin.js` `L1652-L1702`):** Cho phép sửa `CHI_TIET_HOA_DON` và `HOA_DON` đã thanh toán/đã hủy nếu không thay đổi trường `trang_thai`.
3. **[Cần cải thiện] Lỗi thoát HTML chưa đồng nhất (`admin.js` `L1304`, `booking.js`):** Trong `renderAdvancedTable`, giá trị `val` ở cột FK không được bọc `AnyenDB.escapeHtml` khi `ref` tìm thấy (`${val} [...]`). Hầu hết các trường text khác đã escape qua `AnyenDB.escapeHtml` (tốt).
4. **[Cần cải thiện] `parseFLAC` trong `anyen-music.js` (`L660-L671`) không kiểm tra whitelist MIME ảnh:** Truyền thẳng `mime` từ metadata của file FLAC vào `new Blob([r.data], { type: r.mime })` (nguy cơ chứa `image/svg+xml` hoặc MIME không phải ảnh nếu file âm thanh bị chỉnh sửa ác ý). Ngoài ra, `playlist.json` không kiểm tra giao thức an toàn của `src`/`coverSrc`.
5. **[Cần cải thiện] Xác thực khách tại bàn không cần `ma_dat_ban` (`booking.js` `L172-L249`):** Chỉ cần nhập SĐT (và chọn bàn đang bận) là có thể gọi thêm món vào hóa đơn bàn đó (`addDishToActiveTable`).

### Hiệu năng (Performance)
1. **[Nghiêm trọng] Vòng lặp `requestAnimationFrame` chạy mãi mãi & tính toán metaball per-pixel trên CPU (`anyen-music.js` `L230-L316`, `L1538-L1553`):**
   - `loop()` tự gọi `requestAnimationFrame(loop)` vĩnh viễn ngay cả khi chưa phát nhạc hoặc dock đang đóng.
   - `Slime.prototype.render()` quét từng pixel lưới `CELL = 2` bằng JS thuần kết hợp `blobsAt` lồng `O(n * pixels)` và `putImageData` mỗi frame, gây nóng máy và tụt FPS trên thiết bị cấu hình thấp.
2. **[Cần cải thiện] Nạp & giữ nguyên 3.27 MB base64 trên RAM (`anyen-models.js` + `assets/models/file-preview.js`):** Khi chạy ở `file://`, `window.AnyenFileModels` tiếp tục chiếm ~3.27 MB bộ nhớ JS heap sau khi đã gán xong `viewer.src`.
3. **[Cần cải thiện] Truy vấn lặp `O(N * M)` & Re-render toàn bộ DOM khi gõ tìm kiếm / chọn món (`admin.js`, `booking.js`, `anyen-music.js`):**
   - `renderOrdersView`, `renderFloorMap`, `renderZoneTables`, `renderMyBookings` liên tục dùng `.find()` / `.filter()` tuyến tính trong vòng `.map()` và thay thế toàn bộ `innerHTML` mỗi lần thay đổi giỏ hàng (`adjustCart`), gõ tìm kiếm (`oninput`), hoặc load metadata từng bài hát (`renderList`).
   - `anyen-music.js` ghi `localStorage` mỗi `400ms` (`L1295-L1298`) suốt lúc nghe nhạc.

---

## 6. Đề xuất tái cấu trúc (Actionable Refactor)

### Thứ tự ưu tiên sửa lỗi

#### **[Nghiêm trọng]**
1. **Khóa tuyệt đối `HOA_DON` & `CHI_TIET_HOA_DON` đã chốt trong `admin.js` (`L1652-L1702`):** Chuyển toàn bộ logic tạo/sửa `HOA_DON`, `CHI_TIET_HOA_DON` và cập nhật trạng thái về các hàm chuẩn hóa của `AnyenDB`; chặn ngay ở `handleEntityFormSubmit` nếu đơn gốc ở trạng thái `'Đã thanh toán'` hoặc `'Đã hủy'`.
2. **Sửa luồng tra cứu lịch hẹn không đăng nhập ở `booking.js` (`L606-L640`) & `openBusyTableModal`:** Yêu cầu nhập `ma_dat_ban` + `so_dien_thoai` (gọi `AnyenDB.lookupBooking`) để tra cứu đầy đủ đa thiết bị mà không phụ thuộc `BookingReceipt` cục bộ, đồng thời chống IDOR ở thao tác tại bàn.
3. **Gỡ bỏ công cụ xuất SQL & lộ mật khẩu trên `login.js` / `login.html` (`L131-L168`):** Không đưa hàm sinh SQL INSERT và `mat_khau_ma_hoa` lên giao diện khách hàng công khai; tách demo quick-login chỉ dành cho tài khoản seed.
4. **Dừng `requestAnimationFrame` khi rảnh & kiểm tra MIME ảnh ở `anyen-music.js` (`L671`, `L1538`):** Chỉ chạy `rAF` khi đang phát nhạc hoặc đang có hiệu ứng chuyển trạng thái; chặn MIME không nằm trong whitelist (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) ở `parseFLAC`.

#### **[Cần cải thiện]**
1. **Đồng bộ Drawer & Sơ đồ bàn (`admin.js`):** Sửa `steps` thành đủ 4 bước (`['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ', 'Đã thanh toán']`); bổ sung khu vực chọn/gỡ voucher gọi `AnyenDB.applyInvoiceVoucher` trong Drawer; đồng bộ logic hiển thị ngày trên Sơ đồ Bàn với `syncTableStatusFromInvoices`; lọc bỏ bàn thuộc khu vực ngưng phục vụ trong `openNewBookingModal`; thêm `storage` listener.
2. **Hoàn thiện kiểm tra ngày giờ, sức chứa & giỏ món ở `booking.js` / `dat-ban.html`:** Đặt `min` cho `#res-date`, disable các khung giờ đã qua của hôm nay, cảnh báo/vô hiệu hóa chọn bàn thiếu chỗ, dọn `cart` nếu món ngừng bán, sửa `applyHashRoute` hỗ trợ `#step-menu`, và giữ nguyên nội dung ô tìm kiếm khi có sự kiện `storage`.
3. **Sửa lỗi `blob:` leak & kéo thả dock ở `anyen-music.js`:** Thu hồi `URL.revokeObjectURL(t.cover)` khi xóa bài; mở dock khi `dragenter` có file; bỏ listener `resumeOnClick` toàn trang gây phát nhạc bất ngờ khi bấm nút khác; chuyển `anyen.musicState` sang lưu `trackId` thay vì index `cur`.
4. **Thêm `script.onerror` & giải phóng RAM ở `anyen-models.js`:** Fallback về `path` gốc nếu `file-preview.js` lỗi hoặc thiếu key, và dọn `window.AnyenFileModels` sau khi gắn model.

#### **[Tối ưu thêm]**
1. **Dọn code thừa & tối ưu DOM (`admin.js`, `booking.js`, `anyen-music.js`):** Xóa các biến `customers`/`store` không dùng trong `admin.js`, gộp `handleDateTimeChange` + `handleGuestsChange` trong `booking.js`, xóa biến/hàm thừa trong `MusCore`, debounce ô tìm kiếm `oninput` (`150ms`) và index tra cứu bằng `Map` khi render bảng lớn.
2. **Tách module `anyen-music.js`:** Tách phần đồ họa canvas (`MusCore`), đọc tag nhị phân (`tag-reader.js`) và bộ điều khiển phát nhạc (`player.js`), đồng thời tăng `CELL` lên `3` hoặc `4` trên thiết bị màn hình hẹp để giảm tải CPU.
3. **Chuẩn hóa đóng modal bằng `Escape` / click backdrop** cho các modal trong `admin.html` và `dat-ban.html`.

---

### Code mẫu đề xuất tái cấu trúc cho các phần tệ nhất

#### 1. `admin.js` — Chốt an toàn `HOA_DON` & `CHI_TIET_HOA_DON` trong `handleEntityFormSubmit`

```js
if (isEdit && modalTableName === 'CHI_TIET_HOA_DON') {
  const parentHd = (store.HOA_DON || []).find(h => Number(h.id) === Number(oldRow.hoa_don_id));
  const nextHd = (store.HOA_DON || []).find(h => Number(h.id) === Number(payload.hoa_don_id));
  if ((parentHd && ['Đã thanh toán', 'Đã hủy'].includes(parentHd.trang_thai)) ||
      (nextHd && ['Đã thanh toán', 'Đã hủy'].includes(nextHd.trang_thai))) {
    AnyenUI.showToast('Không thể chỉnh sửa chi tiết món của hóa đơn đã chốt.', 'error');
    return;
  }
  const mon = (store.MON_AN || []).find(m => Number(m.id) === Number(payload.mon_an_id));
  const dg = mon ? Number(mon.gia) : 0;
  rows[idx] = Object.assign({}, oldRow, payload, { don_gia: dg, thanh_tien: dg * payload.so_luong });
  AnyenDB.recalculateHoaDonTotals(rows[idx].hoa_don_id, now);
  if (Number(oldRow.hoa_don_id) !== Number(rows[idx].hoa_don_id)) {
    AnyenDB.recalculateHoaDonTotals(oldRow.hoa_don_id, now);
  }
} else if (isEdit && modalTableName === 'HOA_DON') {
  if (['Đã thanh toán', 'Đã hủy'].includes(oldRow.trang_thai)) {
    AnyenUI.showToast('Hóa đơn đã thanh toán/hủy — đã khóa toàn bộ chỉnh sửa.', 'error');
    return;
  }
  const targetBan = (store.BAN || []).find(b => Number(b.id) === Number(payload.ban_id));
  if (!targetBan || targetBan.trang_thai === 'Bảo trì') {
    AnyenUI.showToast('Bàn đã chọn không tồn tại hoặc đang bảo trì.', 'error');
    return;
  }
  if (!Number.isInteger(payload.so_nguoi) || payload.so_nguoi < 1 || Number(targetBan.suc_chua) < payload.so_nguoi) {
    AnyenUI.showToast(`Số khách không hợp lệ hoặc vượt sức chứa bàn ${targetBan.so_ban}.`, 'error');
    return;
  }
  const clash = AnyenDB.findTableConflict(targetBan.id, payload.ngay_dat, payload.gio_den, oldRow.id);
  if (clash && !['Đã thanh toán', 'Đã hủy'].includes(payload.trang_thai)) {
    AnyenUI.showToast(`Bàn ${targetBan.so_ban} đã trùng giờ với đơn #${clash.id}.`, 'error');
    return;
  }

  // Không cho ghi đè tay các cột tiền tự động tính
  const safePayload = Object.assign({}, payload);
  delete safePayload.tong_tien_goc;
  delete safePayload.tien_giam;
  delete safePayload.tong_thanh_toan;
  delete safePayload.ma_voucher;

  const oldSt = oldRow.trang_thai;
  const oldBanId = oldRow.ban_id;
  rows[idx] = Object.assign({}, oldRow, safePayload, { trang_thai: oldSt, ngay_cap_nhat: now });
  AnyenDB.recalculateHoaDonTotals(oldRow.id, now);

  if (oldSt !== payload.trang_thai) {
    const stRes = AnyenDB.transitionInvoiceStatus(oldRow.id, payload.trang_thai, { phuong_thuc: payload.phuong_thuc });
    if (!stRes.ok) {
      rows[idx] = oldRow;
      AnyenDB.saveDB();
      AnyenUI.showToast(stRes.error, 'error');
      return;
    }
  }
  if (Number(oldBanId) !== Number(payload.ban_id)) AnyenDB.syncTableStatusFromInvoices(oldBanId, null, now);
  AnyenDB.syncTableStatusFromInvoices(payload.ban_id, null, now);
}
```

#### 2. `booking.js` — Gộp `handleSlotChange` & tra cứu an toàn bằng `lookupBooking`

```js
function handleSlotChange() {
  const slot = getSelectedSlot();
  const tables = AnyenDB.getVisibleRowsForTable('BAN');
  const current = tables.find(b => Number(b.id) === Number(selectedBanId));
  if (!current || current.trang_thai === 'Bảo trì' || Number(current.suc_chua) < slot.guests ||
      !AnyenDB.isTableFree(current.id, slot.ngayDat, slot.gioDen)) {
    const auto = AnyenDB.pickAvailableTable(slot.guests, null, slot.ngayDat, slot.gioDen);
    selectedBanId = auto ? Number(auto.id) : null;
  }
  renderZoneTables();
  updateSummary();
}

function lookupGuestInvoices(store) {
  const phone = AnyenDB.normalizePhone(phoneLookupQuery);
  if (!phone) return [];
  if (bookingCodeQuery) {
    const found = AnyenDB.lookupBooking(bookingCodeQuery, phone);
    return found ? [found] : [];
  }
  // Trả kết quả có mã đặt bàn trên cùng thiết bị đã nhớ biên nhận, hoặc yêu cầu nhập mã đặt bàn cho các đơn khác
  return (store.HOA_DON || [])
    .filter(h => AnyenDB.normalizePhone(h.sdt_lien_he) === phone)
    .sort((a, b) => Number(b.id) - Number(a.id));
}
```

#### 3. `anyen-music.js` — Dừng `rAF` khi nhàn rỗi, thu hồi `blob:` cover & lọc MIME ảnh FLAC

```js
const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
function sanitizeImageMime(mime, data) {
  const cleanMime = String(mime || '').trim().toLowerCase();
  if (IMAGE_MIMES.has(cleanMime)) return cleanMime;
  return data && data[0] === 137 ? 'image/png' : 'image/jpeg';
}

function revokeTrackUrls(t) {
  if (!t) return;
  if (t.url && t.url.startsWith('blob:')) URL.revokeObjectURL(t.url);
  if (t.cover && t.cover.startsWith('blob:')) URL.revokeObjectURL(t.cover);
}

let rafId = 0;
function wakeLoop() {
  if (!rafId) rafId = requestAnimationFrame(loop);
}

function loop(nowT) {
  rafId = 0;
  if (document.hidden || !G) return;
  let mx = 0;
  for (let i = 0; i < G.n; i++) if (bars.h[i] > mx) mx = bars.h[i];
  if (!playing && u === uT && mx < 0.004 && !dirty) {
    last = 0;
    return; // Dừng hẳn rAF khi đã tĩnh
  }
  const dt = last ? Math.min(0.05, (nowT - last) / 1000) : 0.016;
  last = nowT;
  const t = (nowT - t0) / 1000;
  readSpectrum(t, dt);
  bars.update(spec, dt);
  u += Math.sign(uT - u) * Math.min(Math.abs(uT - u), dt / 1.35);
  MusCore.frame(g, slime, G, bars, t, MusCore.sm(0, 1, u), bass);
  dirty = false;
  rafId = requestAnimationFrame(loop);
}
```

#### 4. `anyen-models.js` — Fallback an toàn khi lỗi tải & giải phóng bộ nhớ `file-preview.js`

```js
(function () {
  function attachModels(localSources) {
    const map = localSources && typeof localSources === 'object' ? localSources : null;
    for (const viewer of document.querySelectorAll('model-viewer[data-model-src]')) {
      const path = viewer.dataset.modelSrc;
      if (!path) continue;
      viewer.src = (map && map[path]) || path;
    }
    if (window.AnyenFileModels) window.AnyenFileModels = null;
  }

  function boot() {
    if (location.protocol === 'file:') {
      const script = document.createElement('script');
      script.src = 'assets/models/file-preview.js';
      script.onload = () => attachModels(window.AnyenFileModels);
      script.onerror = () => attachModels(null);
      document.head.appendChild(script);
    } else {
      attachModels(null);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
```
