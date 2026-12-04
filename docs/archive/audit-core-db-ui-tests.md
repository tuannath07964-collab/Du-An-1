# Báo cáo Kiểm tra Chuyên sâu (Deep Code Audit)

- **Ngày kiểm tra:** 2026-12-02
- **Quy trình áp dụng:** [audit.md](../../.agent/workflows/audit.md)
- **Phạm vi kiểm tra:**
  - Tầng dữ liệu: [anyen-db.js](../../frontend/src/js/data/anyen-db.js)
  - Giao diện dùng chung: [anyen-ui.js](../../frontend/src/js/ui/anyen-ui.js)
  - Kiểm thử đặt bàn & dữ liệu: [check-reservations.cjs](../../tests/check-reservations.cjs)
- **Ngữ cảnh đối chiếu trực tiếp:** [admin.js](../../frontend/src/js/pages/admin.js), [booking.js](../../frontend/src/js/pages/booking.js), [login.js](../../frontend/src/js/pages/login.js), [reservations.js](../../frontend/src/js/pages/home/reservations.js), [daylight.css](../../frontend/src/css/daylight.css), [anyen-portal.css](../../frontend/src/css/anyen-portal.css)
- **Trạng thái:** Chỉ kiểm toán và xuất báo cáo, chưa chỉnh sửa mã nguồn.

---

## 1. Lỗi & Sai sót (Bugs & Edge Cases)

### `frontend/src/js/data/anyen-db.js`
- **Vượt rào khóa hóa đơn đã chốt khi truyền cùng trạng thái (`L1083`, `L1113`, `L1166`):** Điều kiện khóa `oldStatus !== newStatus` bỏ lọt trường hợp gọi `transitionInvoiceStatus(id, 'Đã thanh toán', { phuong_thuc: '...' })` trên đơn **đã thanh toán** hoặc **đã hủy**, cho phép ghi đè `phuong_thuc` và `ngay_cap_nhat` lên hóa đơn đã chốt sổ. Ngoài ra, `extra.phuong_thuc` không được kiểm tra có thuộc `PAYMENT_METHODS` hay không.
- **Lệch trạng thái Voucher & Điểm thưởng khi sửa món hoặc đơn 0đ (`L960-L972`, `L1007-L1020`, `L1142-L1160`):**
  - `applyInvoiceVoucher` so sánh `v.code === code` phân biệt hoa/thường và không `trim()`, trong khi `calculateVoucherDiscount` chuẩn hóa `trim().toUpperCase()`.
  - Khi hóa đơn đã gắn `LINHLONG50K` / `VIP15`, nếu nhân viên giảm bớt món khiến `tong_tien_goc < minOrder`, `recalculateHoaDonTotals` tính `tienGiam = 0` nhưng **không xóa `ma_voucher` và `voucher_id`** -> voucher tiếp tục bị giam trong `held` (`L936`) cho tới tận lúc thanh toán.
  - Với đơn `0 đ` không có món, khách vẫn được áp `ANYEN10` (`minOrder: 0`), và khi thanh toán vẫn được cộng tối thiểu `10` điểm (`Math.max(10, ...)` ở `L1157`) dù không chi tiêu đồng nào.
- **Mất kiểm tra trùng lịch qua nửa đêm & sai lệch `today` ở trạng thái bàn (`L1054-L1066`, `L1272-L1287`):**
  - `activeTableInvoice` chỉ đối chiếu `h.ngay_dat === date`, nên đơn `23:00` ngày N và `00:30` ngày N+1 không bị phát hiện trùng dù cách nhau dưới 120 phút; nếu `h.gio_den` hỏng làm `timeToMinutes` trả về `NaN`, phép so sánh `Math.abs(NaN - start) < 120` thành `false` và âm thầm bỏ qua xung đột.
  - `syncTableStatusFromInvoices` chỉ xét đơn `ngay_dat === today`, khiến bàn có đơn `20:00` tối nay bị đánh dấu `"Đã xác nhận"` từ sáng sớm, đồng thời lệch với `renderFloorMap` trong `admin.js` (`L274-L288`, hiển thị cả đơn ngày mai trên thẻ bàn đang gắn badge `"Trống"`). Các đơn mở của ngày hôm qua cũng bị kẹt vĩnh viễn khi sang ngày mới.
- **Lỗi logic trong `createReservation` (`L1327-L1546`):**
  - Nếu `isStaff` tạo đơn truyền `so_dien_thoai` của hội viên cùng `ma_voucher` nhưng không truyền `khach_hang_id`, `memberId` ở `L1439` bị `undefined`, gây lỗi không tìm thấy voucher trước khi dòng `L1458` kịp tra khách theo SĐT. Nếu truyền `khach_hang_id` không tồn tại, hệ thống lại tự tạo khách mới thay vì báo lỗi.
  - Nếu khách đã đăng nhập (`CUSTOMER`) nhưng không có bản ghi `KHACH_HANG` và có nhập SĐT, `L1466` kiểm tra `!normInputPhone` làm gán `tai_khoan_id: null` -> đơn của user đang đăng nhập biến thành đơn khách vãng lai không xem lại được trong tài khoản.
  - Truyền `payload = null/undefined` hoặc `gio_den = '9:30'` (1 chữ số giờ) gây crash hoặc bị `isValidTimeStr` từ chối sai.
- **Lỗi runtime tiềm ẩn trên môi trường thực tế & dữ liệu biên:**
  - `createBookingCode` (`L588`) và `exchangeVoucher` (`L953`) gọi `crypto.randomUUID()` / `crypto.getRandomValues()`: trong ngữ cảnh không phải Secure Context (ví dụ mở qua HTTP IP mạng LAN thay vì `localhost`/`https`), `crypto.randomUUID` là `undefined` và gây crash.
  - `lookupBooking` (`L1553`) gọi `row.ma_dat_ban.replace(...)` không có fallback `|| ''`: sẽ crash nếu có bản ghi `HOA_DON` thiếu `ma_dat_ban`.
  - `getNextId` (`L673`) dùng `Math.max.apply(null, ...)` sẽ ném `RangeError` nếu mảng lớn.
  - `registerCustomer` (`L791`, `L816`) kiểm tra `!password.trim()` nhưng đo độ dài và lưu bằng `password` thô (cho phép mật khẩu kiểu `'   a'`), đồng thời không chuẩn hóa `so_dien_thoai` khi lưu vào `KHACH_HANG`.
- **Sai lệch phân quyền mặc định (`getRoleGroup`, `L701-L707`):** Fallback cuối hàm trả `'STAFF'` thay vì `'CUSTOMER'` / `'GUEST'`, khiến bất kỳ vai trò mới nào được tạo ở Admin (như `"Khách VIP"`) tự động nhận quyền Nhân viên. Ngoài ra `getAllowedEntitiesForRole('STAFF')` (`L852`) không liệt kê `KHU_VUC` nhưng `getVisibleRowsForTable` (`L898`) lại trả về toàn bộ `KHU_VUC`, `NHAN_VIEN`, `VAI_TRO` cho `STAFF`.

### `frontend/src/js/ui/anyen-ui.js`
- **Phụ thuộc ngầm `AnyenDB` không kiểm tra (`L58`, `L79`, `L123`, `L207`):** Nếu file load sai thứ tự hoặc thiếu `AnyenDB`, toàn bộ hàm UI đều ném `ReferenceError`.
- **Trạng thái màu nhập nhằng trên UI (`L69-L75`):** `'Đã xác nhận'` và `'Đang phục vụ'` dùng chung `'rose'` (`ay-badge-rose`), còn `'Đã hủy'` lại rơi vào `'slate'` giống `'Bảo trì'` -> nhân viên khó phân biệt đơn đã đặt trước với bàn có khách đang ngồi, và dễ nhầm đơn đã hủy.
- **Lỗi biên trong `openConfirmDialog` (`L218-L271`) & `renderDishVisual` (`L93-L120`):**
  - `openConfirmDialog(undefined)` crash ở `L242`; gọi khi modal trước đang mở sẽ đè mất callback cũ.
  - `renderDishVisual(null)` crash ở `L94`; thẻ `<img>` khi URL ảnh bị 404 sẽ hiển thị ảnh vỡ thay vì fallback về hình SVG.
- **Không đồng bộ theme sáng trên viền Toast (`L51-L55` vs `daylight.css` `L90-L108`):** `daylight.css` override nền và chữ của `.bg-rose-950/95`, `.bg-amber-950/95` nhưng chưa override `.border-rose-500/50` và `.border-amber-500/50`, đồng thời không giới hạn số lượng toast chồng lên nhau.

### `tests/check-reservations.cjs`
- **Kiểm tra trên instance bộ nhớ cũ sau khi reload (`L124-L125`):** `L124` gọi `openDatabase(storage)` để kiểm tra sau reload nhưng không gán lại biến, dẫn đến `L125` assert trên `api.getDB()` của instance **cũ** trên RAM thay vì instance mới đọc từ `storage`.
- **Giả lập Web Storage & Browser Context chưa sát thực tế (`L11-L20`):**
  - `browserStorage` dùng `Map` không ép kiểu giá trị thành `String(value)` như `localStorage` chuẩn; không giả lập `window.addEventListener` nên phần lắng nghe sự kiện `storage` (`anyen-db.js` `L514`) không được kiểm thử.
  - Phụ thuộc ngày giờ hệ thống thực (`new Date()` + 3 ngày ở `L61-L62` và `L77-L78`), khiến không test được ca đặt trong ngày hôm nay (`gioDen < now` vs `gioDen >= now`).
- **Bypass luồng đăng nhập & phụ thuộc vị trí mảng cứng (`L99`, `L105`, `L125`):** Tự ghi trực tiếp `storage.set(api.SESSION_KEY, String(id))` thay vì đi qua `api.login()`, và đọc `KHACH_HANG[0]` theo chỉ số mảng cứng thay vì tìm theo `id === 1`.

---

## 2. Code chắp vá & Nợ kỹ thuật (Hacky Code & Tech Debt)

### `frontend/src/js/data/anyen-db.js`
- **Vá schema ngầm & lệch pha với `ENTITIES`:** Các trường thực tế của `HOA_DON` (`ma_dat_ban`, `ma_cu`, `ten_lien_he`, `sdt_lien_he`, `voucher_id`) và mảng lồng `KHACH_HANG.vouchers` (`L954`) được ghép thêm ngoài luồng, không khai báo trong `ENTITIES` (`L85-L99`, `L163-L188`), vi phạm chuẩn 1NF của ERD 11 bảng và khiến công cụ CRUD Admin không quản lý được các cột này.
- **Migration vá cứng theo ID seed (`L520-L582`):** `repairLegacySeedTotals` và `repairLegacySeedHistory` hardcode ID `3, 4, 5` và các tổng tiền cũ trực tiếp vào `loadDB()` thay vì dùng `schemaVersion` + mảng migrations có cấu trúc.
- **Hàm "ôm đồm" (God functions) & phá vỡ đóng gói tầng dữ liệu:**
  - `createReservation` (~220 dòng, `L1327-L1546`) và `transitionInvoiceStatus` (~124 dòng, `L1069-L1192`) gộp chung validate, RBAC, tìm bàn, xử lý voucher, tạo khách, tính tiền, ghi log, đồng bộ bàn và lưu storage.
  - Thiếu API tạo/sửa bản ghi chung có kiểm tra FK/UK/validation, đẩy `admin.js` (`L1526-L1751`) phải tự sửa thẳng vào mảng `store[tableName]`.
- **Phong cách và hợp đồng trả về thiếu nhất quán:** Trộn lẫn ES5 (`function ()`, `.indexOf !== -1`, `Object.assign`) với ES6+ (`=>`, `?.`, `??=`, `Set`, `Map`), trộn đặt tên Anh–Việt (`recalculateHoaDonTotals` vs `availableVouchers`), và các hàm trả kiểu dữ liệu khác nhau (`{ ok, error }`, entity/`null`, hoặc `boolean`/`undefined` ở `syncTableStatusFromInvoices`).

### `frontend/src/js/ui/anyen-ui.js`
- **Thao tác chuỗi SVG cứng (`L29-L33`):** `icon()` dùng `.replace('class="w-4 h-4"', ...).replace('class="w-3.5 h-3.5"', ...)` rất mong manh nếu kích thước mặc định trong `ICONS` đổi khác.
- **Phân loại icon món ăn dựa vào chuỗi tiếng Việt (`L104-L113`):** Kiểm tra `.includes('chính')`, `.includes('trà')`, `.includes('tráng miệng')` trên `categoryName`; nếu quản lý đổi tên danh mục trong DB, giao diện fallback sai motif.
- **Lặp markup thanh điều hướng (`L190-L198`):** Render `${linksHtml}` 2 lần trong DOM cho desktop và mobile thay vì dùng một `<nav>` responsive bằng CSS.
- **Gắn sự kiện thủ công & phụ thuộc chặt class dark-theme:** Mỗi lần render lại `#ay-top-nav` buộc caller nhớ gọi lại `bindTopNavEvents(cb)` (`booking.js` `L27-L28`, `login.js` `L212-L216`); `openConfirmDialog` dùng `onclick = ...` trực tiếp.

### `tests/check-reservations.cjs`
- **Gom quá nhiều trách nhiệm vào 4 test case lớn (`L33-L126`):** Mỗi `test(...)` gộp nhiều luồng nghiệp vụ khác nhau (migration + persistence + custom row; validation + conflict; lookup + multi-contact + auth; voucher + checkout) mà không tách thành các `subtest` nhỏ.
- **Code nối sau chắp vá:** Khối test cuối (`L96-L126`) viết dính không khoảng trắng (`{ngay_dat:'2099-05-05',...}`) khác hẳn định dạng 95 dòng đầu, lặp lại logic tạo ngày tương lai (`L61-L62`, `L77-L78`).

---

## 3. Code thừa (Dead & Redundant Code)

### `frontend/src/js/data/anyen-db.js`
- **Tham số & biến không sử dụng:**
  - `preferredStatus` trong `syncTableStatusFromInvoices(banId, preferredStatus, timestamp)` (`L1046`) hoàn toàn không được dùng trong thân hàm.
  - `khRow` trong `transitionInvoiceStatus` (`L1088-L1090`) được tìm ra nhưng không dùng trường nào của nó (chỉ kiểm tra `khRow &&` ở `L1101`).
  - `preferredBanId` trong `pickAvailableTable` (`L1302`): tất cả chỗ gọi trong `anyen-db.js` và `booking.js` đều truyền `null`.
- **Nhánh điều kiện chết & thao tác lặp thừa:**
  - `initialStatus === 'Đã thanh toán'` tại `L1522` không bao giờ xảy ra vì `L1376` chỉ cho phép `['Chờ xác nhận', 'Đã xác nhận', 'Đang phục vụ']`.
  - Hai nhánh kiểm tra `!ngayXacNhan` tách rời cho `'Đã xác nhận'` và `'Đang phục vụ'` ở `L1135-L1140` trùng hệt nhau.
  - `addOrUpdateOrderItem` gọi `recalculateHoaDonTotals` (`L1253`, bên trong đã gọi `saveDB()`) rồi gọi `saveDB()` lần 2 ngay tại `L1254`.
- **Export chưa có caller ngoài trong toàn bộ frontend đã kiểm tra:** `appendLichSuHoaDon`, `verifyInvoiceGuestOwnership`, `findChildReferences`, `getCurrentAccountId`, `getCurrentAccount` (chỉ dùng nội bộ `anyen-db.js`); `applyInvoiceVoucher` và `availableVouchers` hiện chỉ được gọi bởi `tests/check-reservations.cjs` mà **chưa được nối vào UI quản lý hóa đơn** ở `admin.js` hay `booking.js`.

### `frontend/src/js/ui/anyen-ui.js`
- **5/19 icon trong `ICONS` không được sử dụng ở bất kỳ trang/module frontend nào đã kiểm tra:** `database` (`L15`), `search` (`L19`), `plus` (`L20`), `edit` (`L25`), `trash` (`L26`).
- **Hàm bọc trùng lặp:** `getTableStatusBadge` (`L82-L84`) gần như trùng hoàn toàn với `getInvoiceStatusBadge` (`L77-L80`).

### `tests/check-reservations.cjs`
- **Context thừa trong VM (`L18`):** Truyền `sessionStorage: browserStorage` vào `vm.runInNewContext`, trong khi `anyen-db.js` không hề sử dụng `sessionStorage`.
- **Assertion trùng lặp trên 2 instance lệch nhau (`L124-L125`):** Kiểm tra `availableVouchers(1)` trên instance mới tạo nhưng không giữ tham chiếu để kiểm tra `vouchers[0].used` trên cùng instance đó.

---

## 4. Thành phần còn thiếu (Missing Pieces)

### `frontend/src/js/data/anyen-db.js`
- **Thiếu `try/catch` cho `localStorage` ở nhóm hàm Session Auth:** `getCurrentAccountId` (`L680`), `login` (`L771`), `registerCustomer` (`L835`), `logout` (`L840`) sẽ ném exception nếu trình duyệt khóa storage.
- **Nuốt lỗi `saveDB()` im lặng (`L649-L651`):** Khi `localStorage` đầy (`QuotaExceededError`), `saveDB()` không trả trạng thái `false` hay thông báo lỗi, khiến người dùng tưởng đơn/thanh toán đã lưu trong khi tải lại trang sẽ mất sạch.
- **Thiếu kiểm tra đầu vào & tính năng nghiệp vụ thiết yếu:**
  - Thiếu kiểm tra `payload && typeof payload === 'object'` ở `createReservation` và `registerCustomer`.
  - Thiếu kiểm tra `phuong_thuc` thuộc `PAYMENT_METHODS` ở `createReservation` và `transitionInvoiceStatus`.
  - Thiếu kiểm tra RBAC ở `addOrUpdateOrderItem` (`L1194`), dẫn đến bất kỳ caller nào cũng sửa/xóa món của hóa đơn đang mở mà không cần quyền nhân viên hay sở hữu đơn.
  - Thiếu chặn xóa hóa đơn `'Đã thanh toán'` trong `deleteRecord` (`L1631`) để bảo toàn sổ sách kế toán.
  - Thiếu cơ chế phát sự kiện thay đổi dữ liệu để các trang đang mở (`admin.js`, `login.js`) tự đồng bộ khi tab khác đổi `STORAGE_KEY` / `SESSION_KEY`.

### `frontend/src/js/ui/anyen-ui.js`
- **Thiếu Accessibility (a11y) và điều khiển bàn phím:**
  - `openConfirmDialog` (`L218-L271`) thiếu `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, thiếu đóng bằng phím `Escape` hoặc click ra vùng tối bên ngoài, và không khôi phục focus sau khi đóng.
  - `#ay-toast-box` thiếu `role="status"` / `aria-live="polite"`; các SVG trang trí trong `ICONS` thiếu `aria-hidden="true"`.
- **Thiếu phòng vệ đầu vào & cơ chế kiểm soát hiển thị:** Thiếu kiểm tra `options` hợp lệ ở `openConfirmDialog`, thiếu kiểm tra `document.body` ở `ensureToastContainer`, thiếu giới hạn số toast hiển thị đồng thời, và thiếu fallback nội bộ nếu `AnyenDB` chưa load.

### `tests/check-reservations.cjs`
- **Thiếu kiểm thử cho các luồng quan trọng nhất của hệ thống:**
  - Không test `login`, `registerCustomer`, `logout`, tài khoản bị khóa (`dang_hoat_dong: false`), `getRoleGroup`, `getVisibleRowsForTable`.
  - Không test `addOrUpdateOrderItem` và `deleteRecord` (ràng buộc FK).
  - Không test các case lỗi của `transitionInvoiceStatus` (nhảy cóc trạng thái, mở lại đơn đã chốt, guest hủy sai SĐT hoặc sai trạng thái, truyền cùng trạng thái kèm `phuong_thuc` trên đơn đã thanh toán).
  - Không test đơn trong ngày quá khứ/tương lai gần, bàn `'Bảo trì'`, khu vực ngưng phục vụ, và kịch bản giảm món khiến tổng tiền rớt dưới `minOrder` của voucher.
  - Không có test nào cho `anyen-ui.js`.

---

## 5. Bảo mật & Hiệu năng (Security & Performance)

### Bảo mật (Security)
1. **[Nghiêm trọng] Lưu và đối chiếu mật khẩu dạng plain-text (`anyen-db.js` `L756`, `L816`):** `registerCustomer` ghi nguyên mật khẩu thô vào cột `mat_khau_ma_hoa`, trong khi dữ liệu mẫu dùng chuỗi giả hash `$2a$10$hash_...` và trang `admin.js` / `login.js` điền thẳng giá trị này để đăng nhập nhanh. Mật khẩu của tài khoản mới lộ hoàn toàn qua `localStorage`, DevTools và nút Export JSON.
2. **[Nghiêm trọng] Lỗ hổng leo thang đặc quyền ở `getRoleGroup` (`anyen-db.js` `L706`) & Bypass RBAC:**
   - Vai trò lạ mặc định được gán `'STAFF'`.
   - `addOrUpdateOrderItem`, `recalculateHoaDonTotals`, `getDB` không kiểm tra quyền người gọi -> khách vãng lai hoặc script client có thể gọi trực tiếp `AnyenDB.getDB().TAI_KHOAN` lấy toàn bộ email/mật khẩu hoặc sửa món trên bất kỳ đơn nào.
   - `getVisibleRowsForTable` (`L890-L923`) trả về tham chiếu trực tiếp đến mảng/đối tượng gốc trong RAM thay vì bản sao an toàn.
3. **[Cần cải thiện] IDOR khi hủy đơn / gọi món tại bàn chỉ xác thực bằng SĐT (`anyen-db.js` `L1097-L1104`, `L1557-L1578`):** Không yêu cầu `ma_dat_ban` (`AY-XXXX-XXXX`), chỉ cần biết SĐT của khách và thử `hoaDonId` tuần tự là có thể gọi thêm món hoặc hủy đơn của người khác.
4. **[Cần cải thiện] `renderDishVisual` cho phép mọi `data:` URL (`anyen-ui.js` `L95`):** Regex `/^(https?:\/\/|data:|assets\/|\.\/)/i` cho phép cả `data:text/html,...` hay `data:image/svg+xml,...`; cần giới hạn chỉ nhận `data:image/(png|jpe?g|webp|gif|avif);base64,`.
5. **[Tối ưu thêm] `tests/check-reservations.cjs` (`L90`):** Test đang phụ thuộc giả định `mat_khau_ma_hoa` đăng nhập trực tiếp được như plain-text.

### Hiệu năng (Performance)
- **Truy vấn tuyến tính lặp lồng nhau `O(B * I)` trong `anyen-db.js`:** `loadDB()` (`L637-L639`), `pickAvailableTable` (`L1314`) và `initializeBookingContacts` (`L597-L602`) liên tục quét lại toàn bộ `HOA_DON` trong vòng lặp.
- **Ghi `localStorage` dư thừa:** `addOrUpdateOrderItem` serialize toàn bộ 11 bảng thành JSON và gọi `localStorage.setItem` **2 lần liên tiếp** cho 1 lần thêm/bớt món (`L1253-L1254`).
- **Render DOM & biên dịch lại VM:** `renderTopNav` dựng gấp đôi DOM link điều hướng; `<img>` thiếu `loading="lazy"` và `decoding="async"`. Trong `check-reservations.cjs`, mỗi lần gọi `openDatabase()` biên dịch lại toàn bộ script `anyen-db.js` thay vì dùng `new vm.Script(source)` một lần duy nhất.

---

## 6. Đề xuất tái cấu trúc (Actionable Refactor)

### Thứ tự ưu tiên sửa lỗi

#### **[Nghiêm trọng]**
1. Chốt chặt trạng thái bất biến & kiểm tra thanh toán ở `transitionInvoiceStatus` (`anyen-db.js`).
2. Sửa fallback `getRoleGroup` (`L706`) từ `'STAFF'` sang `'GUEST'`, đồng bộ `getAllowedEntitiesForRole('STAFF')` với `getVisibleRowsForTable`, và thêm kiểm tra RBAC vào `addOrUpdateOrderItem`.
3. Sửa lỗi voucher bị kẹt `voucher_id` trong `recalculateHoaDonTotals` khi tổng tiền giảm xuống dưới `minOrder`, đồng thời chuẩn hóa `trim().toUpperCase()` trong `applyInvoiceVoucher`.
4. Sửa lỗi tìm `khachHang` trước khi kiểm tra voucher và gán `tai_khoan_id` cho user `CUSTOMER` trong `createReservation`.
5. Khắc phục lỗi `crypto.randomUUID()` ở môi trường HTTP LAN và bọc `try/catch` toàn bộ `localStorage` ở các hàm Auth & Storage.
6. Không lưu mật khẩu người dùng tự đăng ký dạng clear-text và yêu cầu `ma_dat_ban` kèm SĐT khi khách vãng lai thao tác trên đơn.

#### **[Cần cải thiện]**
1. Tách màu badge rõ ràng cho `'Đã xác nhận'`, `'Đang phục vụ'` và `'Đã hủy'` trong `anyen-ui.js`.
2. Đồng bộ schema `ENTITIES` với các cột thực tế và dùng `schemaVersion` thay cho migration theo ID seed.
3. Nâng cấp `openConfirmDialog` (a11y, `Escape`, backdrop, focus) và siết regex URL ảnh trong `renderDishVisual`.
4. Sửa assertion trên đúng instance reload ở `tests/check-reservations.cjs` (`L124-L125`), giả lập Web Storage đúng chuẩn, bổ sung test Auth, RBAC, `addOrUpdateOrderItem`, `deleteRecord` và các case lỗi của `transitionInvoiceStatus`.

#### **[Tối ưu thêm]**
1. Bỏ gọi `saveDB()` trùng trong `addOrUpdateOrderItem`, thay `Math.max.apply` ở `getNextId` bằng `reduce`, đánh chỉ mục tra cứu nhanh theo `ban_id`.
2. Xóa các tham số/nhánh/icon chết (`preferredStatus`, `initialStatus === 'Đã thanh toán'`, 5 icon không dùng trong `ICONS`) và gộp 1 `<nav>` responsive trong `renderTopNav`.
3. Biên dịch `vm.Script` 1 lần trong `tests/check-reservations.cjs`.

### Code mẫu đề xuất tái cấu trúc

#### 1. `anyen-db.js` — Storage an toàn, `getRoleGroup`, `recalculateHoaDonTotals` & `transitionInvoiceStatus`

```js
  function safeStorageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeStorageSet(key, value) {
    try { localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
  }
  function createUuid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function getRoleGroup(roleName) {
    const code = normalizeRoleName(roleName);
    if (code === 'ADMIN' || code === 'QUAN_LY' || code === 'QUAN_TRI') return 'ADMIN';
    if (code === 'NHAN_VIEN' || code === 'LE_TAN' || code === 'THU_NGAN') return 'STAFF';
    if (code === 'KHACH_HANG') return 'CUSTOMER';
    return 'GUEST';
  }

  function recalculateHoaDonTotals(hoaDonId, timestamp, skipSave) {
    const store = getDB();
    const hdIdx = (store.HOA_DON || []).findIndex(h => Number(h.id) === Number(hoaDonId));
    if (hdIdx === -1) return null;

    const hd = store.HOA_DON[hdIdx];
    const tongTienGoc = (store.CHI_TIET_HOA_DON || [])
      .filter(c => Number(c.hoa_don_id) === Number(hoaDonId))
      .reduce((sum, c) => sum + (Number(c.thanh_tien) || 0), 0);

    const cleanCode = String(hd.ma_voucher || '').trim().toUpperCase();
    const check = cleanCode ? calculateVoucherDiscount(cleanCode, tongTienGoc) : { valid: false, discount: 0 };
    const tienGiam = check.valid ? Math.min(tongTienGoc, Math.max(0, check.discount)) : 0;

    const updated = Object.assign(hd, {
      ma_voucher: check.valid ? cleanCode : '',
      voucher_id: check.valid ? (hd.voucher_id || null) : null,
      tong_tien_goc: tongTienGoc,
      tien_giam: tienGiam,
      tong_thanh_toan: Math.max(0, tongTienGoc - tienGiam),
      ngay_cap_nhat: timestamp || formatDatetime(new Date())
    });

    if (!skipSave) saveDB();
    return updated;
  }

  function transitionInvoiceStatus(hoaDonId, newStatus, extra) {
    const store = getDB();
    const hd = (store.HOA_DON || []).find(h => Number(h.id) === Number(hoaDonId));
    if (!hd) return { ok: false, error: 'Không tìm thấy hóa đơn.' };
    if (!INVOICE_STATUSES.includes(newStatus)) {
      return { ok: false, error: 'Trạng thái không hợp lệ.' };
    }

    const oldStatus = hd.trang_thai;
    if (oldStatus === 'Đã thanh toán' || oldStatus === 'Đã hủy') {
      return { ok: false, error: 'Hóa đơn đã chốt, không thể thay đổi trạng thái hoặc thông tin.' };
    }

    const ctx = getSessionContext();
    const isStaff = ctx.authenticated && (ctx.roleGroup === 'ADMIN' || ctx.roleGroup === 'STAFF');
    if (!isStaff) {
      const auth = verifyInvoiceGuestOwnership(hd.id, extra && extra.verifyPhone, extra && extra.bookingCode);
      if (!auth.ok) return auth;
      if (oldStatus !== 'Chờ xác nhận' || newStatus !== 'Đã hủy') {
        return { ok: false, error: 'Khách hàng chỉ có thể hủy đơn khi đang ở trạng thái "Chờ xác nhận".' };
      }
    }

    const nextMethod = extra && extra.phuong_thuc !== undefined ? String(extra.phuong_thuc).trim() : null;
    if (nextMethod !== null && !PAYMENT_METHODS.includes(nextMethod)) {
      return { ok: false, error: 'Phương thức thanh toán không hợp lệ.' };
    }

    if (oldStatus === newStatus && (nextMethod === null || nextMethod === hd.phuong_thuc)) {
      return { ok: true, hoaDon: hd };
    }
    if (oldStatus !== newStatus && !(INVOICE_STATUS_FLOW[oldStatus] || []).includes(newStatus)) {
      return { ok: false, error: `Không thể chuyển từ "${oldStatus}" sang "${newStatus}".` };
    }

    const now = formatDatetime(new Date());
    let consumedVoucher = null;
    if (newStatus === 'Đã thanh toán' && hd.voucher_id) {
      consumedVoucher = availableVouchers(hd.khach_hang_id, hd.id)
        .find(v => v.id === hd.voucher_id && v.code === hd.ma_voucher);
      if (!consumedVoucher) return { ok: false, error: 'Ưu đãi không còn thuộc ví của hội viên.' };
    }

    if (!hd.nhan_vien_id && ctx.nhanVien) hd.nhan_vien_id = Number(ctx.nhanVien.id);
    if ((newStatus === 'Đã xác nhận' || newStatus === 'Đang phục vụ') && !hd.ngay_xac_nhan) {
      hd.ngay_xac_nhan = now;
    }
    if (nextMethod !== null) hd.phuong_thuc = nextMethod;

    if (newStatus === 'Đã thanh toán') {
      if (consumedVoucher) {
        if (hd.tien_giam > 0) consumedVoucher.used = true;
        else { hd.voucher_id = null; hd.ma_voucher = ''; }
      }
      hd.ngay_thanh_toan = now;
      const kh = (store.KHACH_HANG || []).find(k => Number(k.id) === Number(hd.khach_hang_id));
      const earned = Number(hd.tong_thanh_toan) > 0 ? Math.max(10, Math.floor(Number(hd.tong_thanh_toan) / 10000)) : 0;
      if (kh && earned > 0) {
        kh.diem_tich_luy = (Number(kh.diem_tich_luy) || 0) + earned;
        kh.ngay_cap_nhat = now;
      }
    }

    hd.trang_thai = newStatus;
    hd.ngay_cap_nhat = now;

    if (oldStatus !== newStatus) {
      const khActor = (store.KHACH_HANG || []).find(k => Number(k.id) === Number(hd.khach_hang_id));
      appendLichSuHoaDon({
        hoa_don_id: hd.id,
        nguoi_thuc_hien_id: ctx.authenticated && ctx.account ? Number(ctx.account.id) : (khActor?.tai_khoan_id || null),
        trang_thai_cu: oldStatus,
        trang_thai_moi: newStatus,
        thoi_gian: now
      });
    }

    syncTableStatusFromInvoices(hd.ban_id, now);
    if (!saveDB()) return { ok: false, error: 'Không thể lưu dữ liệu vào bộ nhớ trình duyệt (Storage đầy hoặc bị khóa).' };
    return { ok: true, hoaDon: hd };
  }
```

#### 2. `anyen-ui.js` — `icon`, `statusClass`, `renderDishVisual` & `openConfirmDialog`

```js
  function escapeText(str) {
    if (global.AnyenDB && typeof global.AnyenDB.escapeHtml === 'function') {
      return global.AnyenDB.escapeHtml(str);
    }
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function icon(name, extraClass) {
    const svg = ICONS[name] || '';
    if (!svg) return '';
    const cls = extraClass || 'w-4 h-4';
    return svg.replace(/<svg\b([^>]*)class="[^"]*"/, `<svg$1aria-hidden="true" class="${escapeText(cls)}"`);
  }

  function statusClass(status) {
    const colors = {
      'Chờ xác nhận': 'amber',
      'Đã xác nhận': 'violet',
      'Đang phục vụ': 'rose',
      'Đã thanh toán': 'emerald',
      'Trống': 'emerald',
      'Đã hủy': 'rose',
      'Bảo trì': 'slate'
    };
    return 'ay-badge-' + (colors[status] || 'slate');
  }

  function renderDishVisual(dish, categoryName) {
    const safeDish = dish || {};
    const rawImg = String(safeDish.hinh_anh || '').trim();
    const isSafeUrl = /^(https?:\/\/|assets\/|\.\/|data:image\/(png|jpe?g|webp|gif|avif);base64,)/i.test(rawImg);
    if (isSafeUrl) {
      return `<img src="${escapeText(rawImg)}" alt="${escapeText(safeDish.ten_mon || 'Món ăn An Yên')}" loading="lazy" decoding="async" class="w-full h-full object-cover" />`;
    }
    // ... fallback SVG motif ...
  }

  function openConfirmDialog(options) {
    const opts = options && typeof options === 'object' ? options : {};
    let modal = document.getElementById('ay-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ay-confirm-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'ay-confirm-title');
      modal.setAttribute('aria-describedby', 'ay-confirm-msg');
      modal.className = 'fixed inset-0 z-[80] hidden bg-black/75 backdrop-blur-sm items-center justify-center p-4';
      // ... nội dung modal ...
      document.body.appendChild(modal);
    }

    const previousFocus = document.activeElement;
    const cancelBtn = document.getElementById('ay-confirm-cancel');
    const okBtn = document.getElementById('ay-confirm-ok');

    function close() {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') close();
    }

    document.getElementById('ay-confirm-title').textContent = opts.title || 'Xác nhận thao tác';
    document.getElementById('ay-confirm-msg').textContent = opts.message || '';
    okBtn.textContent = opts.okLabel || 'Xác nhận';
    cancelBtn.onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };
    okBtn.onclick = () => {
      close();
      if (typeof opts.onConfirm === 'function') opts.onConfirm();
    };

    document.addEventListener('keydown', onKeyDown);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    cancelBtn.focus();
  }
```

#### 3. `tests/check-reservations.cjs` — `vm.Script`, `openDatabase` chuẩn & kiểm thử reload

```js
const dbScript = new vm.Script(source, { filename: 'anyen-db.js' });

function openDatabase(storage = new Map()) {
  const browserStorage = {
    getItem: key => (storage.has(String(key)) ? storage.get(String(key)) : null),
    setItem: (key, value) => storage.set(String(key), String(value)),
    removeItem: key => storage.delete(String(key))
  };
  const listeners = new Map();
  const window = {
    addEventListener: (type, fn) => listeners.set(type, fn)
  };
  dbScript.runInNewContext({
    window,
    crypto: require('node:crypto').webcrypto,
    localStorage: browserStorage
  });
  return window.AnyenDB;
}

function futureDate(api, daysAhead = 3) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  return api.formatDate(dt);
}

test('checkout persists voucher consumption, loyalty points and locks paid invoice', () => {
  const storage = new Map();
  let api = openDatabase(storage);
  assert.ok(api.login('nhanvien1@nhahang.vn', '$2a$10$hash_staff_02').ok);
  assert.ok(api.exchangeVoucher(1, 'ANYEN10').ok);

  assert.ok(api.login('khach1@gmail.com', '$2a$10$hash_cust_03').ok);
  const created = api.createReservation({
    ngay_dat: futureDate(api),
    gio_den: '18:30',
    so_nguoi: 2,
    so_dien_thoai: '0912345678',
    ma_voucher: 'ANYEN10',
    items: [{ mon_an_id: 1, so_luong: 1 }]
  });
  assert.ok(created.ok, created.error);

  assert.ok(api.login('nhanvien1@nhahang.vn', '$2a$10$hash_staff_02').ok);
  for (const status of ['Đã xác nhận', 'Đang phục vụ', 'Đã thanh toán']) {
    const res = api.transitionInvoiceStatus(created.hoaDon.id, status, { phuong_thuc: 'Tiền mặt' });
    assert.ok(res.ok, res.error);
  }
  assert.equal(api.transitionInvoiceStatus(created.hoaDon.id, 'Đã thanh toán', { phuong_thuc: 'Tiền mặt' }).ok, false);

  const reloaded = openDatabase(storage);
  assert.equal(reloaded.availableVouchers(1).length, 0);
  const member = reloaded.getDB().KHACH_HANG.find(k => k.id === 1);
  assert.equal(member.vouchers[0].used, true);
});
```
