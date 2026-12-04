# Báo cáo Kiểm tra Chuyên sâu: Backend Java, Kiểm thử Tích hợp & Tổng hợp Toàn Dự án

- **Ngày kiểm tra:** 2026-12-02
- **Quy trình áp dụng:** [audit.md](../../.agent/workflows/audit.md)
- **Phạm vi kiểm tra Lượt 3:**
  - Kiểm thử tích hợp HTTP: [backend-reservations.cjs](../../tests/backend-reservations.cjs)
  - Backend Java 21:
    - [Server.java](../../backend/src/main/java/vn/anyen/Server.java)
    - [ReservationController.java](../../backend/src/main/java/vn/anyen/controller/ReservationController.java)
    - [ReservationService.java](../../backend/src/main/java/vn/anyen/service/ReservationService.java)
    - [ReservationRepository.java](../../backend/src/main/java/vn/anyen/repository/ReservationRepository.java)
    - [DiningTable.java](../../backend/src/main/java/vn/anyen/model/DiningTable.java)
    - [Reservation.java](../../backend/src/main/java/vn/anyen/model/Reservation.java)
    - [Json.java](../../backend/src/main/java/vn/anyen/util/Json.java)
- **Ngữ cảnh đối chiếu:** [pom.xml](../../backend/pom.xml), [run.ps1](../../backend/run.ps1), [app.js](../../backend/src/main/resources/web/app.js), [booking.js (backend web)](../../backend/src/main/resources/web/booking.js), [staff.js](../../backend/src/main/resources/web/staff.js), [kiểm thử hai lỗi](../TASKS.md#bao-cao-kiem-tra-code), cùng kết quả Lượt 1 ([audit-core-db-ui-tests.md](./audit-core-db-ui-tests.md)) và Lượt 2 ([audit-pages-and-media.md](./audit-pages-and-media.md)).
- **Trạng thái:** Chỉ kiểm toán và xuất báo cáo, chưa chỉnh sửa mã nguồn.

---

## Phần A. Kiểm tra Chuyên sâu Backend Java & `tests/backend-reservations.cjs`

### 1. Lỗi & Sai sót (Bugs & Edge Cases)

#### `backend/src/main/java/vn/anyen/Server.java`
- **Thiếu kiểm tra `null` khi đọc tài nguyên tĩnh (`L24-L25`):** `Server.class.getResourceAsStream("/web/" + file)` trả `null` nếu thiếu file trong classpath/JAR -> gọi `in.readAllBytes()` ném `NullPointerException`, đóng kết nối đột ngột (`x.close()` ở `finally`) mà không trả HTTP status.
- **Thiếu xử lý `args[0]` không hợp lệ & phương thức `HEAD` (`L13`, `L23`):** Truyền cổng không phải số/ngoài dải `0..65535` gây crash lúc khởi động; yêu cầu `HEAD` vào trang tĩnh bị trả `404` thay vì xử lý hợp lệ.

#### `backend/src/main/java/vn/anyen/controller/ReservationController.java`
- **Regex UUID ở route `GET /api/receipts/...` và `POST /api/staff/confirm/...` chưa chuẩn (`L61-L63`):**
  - `path.matches("/api/receipts/[0-9a-f-]{36}")` chỉ khớp chữ thường (`a-f`), từ chối UUID hợp lệ viết hoa (`A-F`) bằng `404`.
  - Ngược lại, chuỗi như `------------------------------------` (36 dấu `-`) khớp regex rồi bị `UUID.fromString` ném `IllegalArgumentException` -> trả `400` thay vì `404`.
- **Phân tích body `fields()` bỏ sót trường hợp biên (`L21-L30`, `L56-L58`):**
  - Không kiểm tra `Content-Type` (`application/x-www-form-urlencoded`); nếu gửi JSON hoặc chuỗi có key không kèm `=`, `fields()` trả về map thiếu trường mà không báo rõ nguyên nhân.
  - Nếu query/body chứa mã `%` hỏng, `URLDecoder.decode` ném `IllegalArgumentException` và trả thông báo lỗi tiếng Anh thô từ JDK thay vì thông báo chuẩn hóa tiếng Việt.
- **Thiếu kiểm tra CSRF header cho các HTTP method ghi khác `POST` & thiếu catch lỗi không lường trước (`L50`, `L68-L70`):**
  - Chỉ kiểm tra `X-AnYen-Request` khi `method.equals("POST")`, còn `catch` chỉ bắt `IllegalArgumentException` (`400`) và `IllegalStateException` (`409`). Nếu phát sinh `RuntimeException` hoặc `IOException` khác, kết nối bị đóng trống không trả JSON lỗi.
- **Xác nhận được cả đơn đã trôi qua quá khứ (`L64`):** `service.confirm(id)` không kiểm tra thời gian đến hoặc điều kiện hợp lệ hiện tại.

#### `backend/src/main/java/vn/anyen/service/ReservationService.java`
- **Không tương thích định dạng giờ `HH:mm:ss` (`L24`):** `if (!time.matches("[0-9]{2}:[0-9]{2}"))` từ chối chuỗi giờ có giây (`18:30:00`) dù chuẩn ISO LocalTime và `AnyenDB` đều dùng dạng này.
- **Chuẩn hóa SĐT vẫn chấp nhận số không thực tế & kén ký tự trắng (`L40-L41`):**
  - `replaceAll("[ ()\\-.]", "")` không loại bỏ tab/ký tự trắng Unicode (`\s`), và regex `0[0-9]{9}` chấp nhận cả `'0000000000'`.
  - Thiếu giới hạn giờ mở cửa hợp lý (cho phép đặt lúc `02:00` sáng) và ngày tối đa trong tương lai (cho phép năm `2099`/`9999`).
- **Tách rời hoàn toàn với hệ thống 11 bảng & quy tắc kinh doanh của `AnyenDB`:**
  - `TABLES` (`L12-L17`) hardcode 10 bàn tĩnh trong code, thiếu trạng thái `'Bảo trì'`, thiếu cờ bật/tắt khu vực, thiếu tự động chọn bàn nhỏ nhất phù hợp (`pickAvailableTable`), và thiếu hoàn toàn thực đơn/món đặt trước/voucher/tài khoản.

#### `backend/src/main/java/vn/anyen/repository/ReservationRepository.java` & `model/*`
- **Mất toàn bộ dữ liệu khi restart & nguy cơ phình bộ nhớ (`ReservationRepository.java` `L8`, `L11-L19`):** `LinkedHashMap` chỉ lưu trong RAM và không bao giờ dọn đơn quá khứ hoặc giới hạn kích thước, có thể dẫn tới tràn bộ nhớ nếu bị spam tạo đơn.
- **Mô hình `Reservation` chỉ có `boolean confirmed` (`Reservation.java` `L7-L10`):** Không hỗ trợ trạng thái `'Đang phục vụ'`, `'Đã thanh toán'`, `'Đã hủy'`, khiến bàn bị giữ vĩnh viễn suốt 120 phút ngay cả khi khách hủy hoặc thanh toán sớm.

#### `backend/src/main/java/vn/anyen/util/Json.java`
- **Xuất JSON lỗi với `NaN` / `Infinity` & NPE khi Map key `null` (`L9-L12`):**
  - `value instanceof Number` trả thẳng `value.toString()`, biến `Double.NaN` hoặc `Infinity` thành JSON không hợp lệ.
  - `e.getKey().toString()` ném `NullPointerException` nếu `Map` chứa key `null`.
  - Kiểu đối tượng lạ không phải `Map`/`Collection`/`Number`/`Boolean`/`null` bị chuyển thành chuỗi `value.toString()`.

#### `tests/backend-reservations.cjs`
- **Không kiểm tra điều kiện an toàn cho vòng đời tiến trình con (`L22`, `L42`):**
  - `once(lines, 'line')` (`L22`) không có timeout; nếu server bị treo trước khi in dòng ready thì test treo mãi. Không gọi `lines.close()` sau khi đọc xong port.
  - `L42` kiểm tra `child.exitCode === null` trước `once(child, 'exit')` — nếu tiến trình vừa thoát giữa 2 câu lệnh trước khi `kill()` hoặc không thoát kịp, `once(child, 'exit')` có thể treo nếu thiếu timeout.
- **Bỏ sót kiểm tra nhiều nhánh & mã lỗi quan trọng:** Chưa test `403` (thiếu `X-AnYen-Request`), `413` (body > 4096 bytes), `400` cho ngày giờ sai/quá khứ/SĐT sai/tên rỗng/quá 100 ký tự, `200` của `GET /api/staff/reservations`, trạng thái `pending` của `/api/tables` trước khi confirm, và route static HTML (`/` -> `200`).

---

### 2. Code chắp vá & Nợ kỹ thuật (Hacky Code & Tech Debt)

- **`Server.java` (`L18-L20`):** Hardcode danh sách 7 route tĩnh trong `Map.of(...)` và bỏ qua `pom.xml` khi `run.ps1` / `tests/backend-reservations.cjs` tự gọi `javac` trực tiếp (`pom.xml` tồn tại nhưng chưa quản lý test hay build thực tế).
- **`ReservationController.java` (`L43-L71`):** Routing thủ công bằng chuỗi `if/else` và regex trực tiếp trong `handle()`, trộn lẫn auth middleware, CSRF check, body parsing, routing và mapping exception vào 1 hàm duy nhất.
- **`ReservationService.java` (`L12-L17`, `L54`):** Hardcode danh sách 10 bàn trong Service thay vì nạp từ cấu hình/Repository; trả `List<Map<String, Object>>` không định kiểu (untyped map) thay vì DTO/record tường minh.
- **`Json.java` (`L8-L21`):** Tự viết serializer đơn giản bằng `StringBuilder`, dễ phát sinh lỗi khi mở rộng kiểu dữ liệu (như `UUID`, `LocalDateTime`, record).
- **`tests/backend-reservations.cjs` (`L11-L45`):** Nhồi toàn bộ luồng kiểm thử (compile, spawn, validation, race condition, midnight overlap, auth, confirm, tables query, 404) vào **1 `test(...)` duy nhất**, format nén sát thiếu khoảng trắng (`const post=...`), khó đọc và khó cô lập lỗi.

---

### 3. Code thừa (Dead & Redundant Code)

- **`tests/backend-reservations.cjs` (`L11`):** Tham số `t` trong `async t => { ... }` không hề được sử dụng.
- **`backend/pom.xml`:** Khai báo cấu hình Maven (`reservation-server`) nhưng không có thư mục test Maven hay plugin đóng gói/chạy, trong khi cả `run.ps1` và `tests/backend-reservations.cjs` đều biên dịch trực tiếp bằng `javac`.
- **`ReservationController.java` (`L1-L73`):** Đường dẫn `/api/tables` dùng `fields(x.getRequestURI().getRawQuery())` và `/api/reservations` dùng `fields(new String(body, ...))` — ổn, không có biến thừa rõ ràng, nhưng `ReservationService.TABLES` giữ thông tin `zone` trùng lặp với cấu trúc `KHU_VUC` bên frontend mà không đồng bộ nguồn dữ liệu.

---

### 4. Thành phần còn thiếu (Missing Pieces)

- **Chức năng nghiệp vụ cốt lõi bị thiếu trên Backend Java:**
  - Chưa có API **hủy đặt bàn** (`cancel`), **check-in nhận bàn** (`Đang phục vụ`), **thanh toán** (`Đã thanh toán`), và **tự động chọn bàn** khi khách không chọn bàn cụ thể.
  - Chưa có cơ chế **lưu trữ bền vững** (SQLite/SQL Server/file) nên mất hết đơn sau khi khởi động lại.
  - Chưa có **giới hạn tần suất (rate limiting)** cho `POST /api/reservations` và `GET /api/receipts/{uuid}`, cũng như chưa có **timeout / shutdown hook** trong `Server.java`.
  - Chưa hỗ trợ `pom.xml` executable JAR hoặc `mvn test`, và chưa có đồng bộ dữ liệu với frontend chính (`AnyenDB`).
- **Kiểm thử còn thiếu trong `tests/backend-reservations.cjs`:**
  - Thiếu tách subtest `t.test(...)`; thiếu kiểm thử các mã `403`, `413`, `400` (thời gian quá khứ, SĐT sai, tên rỗng/quá 100 ký tự), trạng thái `pending` của `/api/tables`, dữ liệu trả về của `GET /api/staff/reservations` khi có `X-Staff-Key` hợp lệ, và kiểm tra static routes.

---

### 5. Bảo mật & Hiệu năng (Security & Performance)

#### Bảo mật
1. **[Cần cải thiện] `Server.java` (`L27-L30`) & `ReservationController.java` (`L38-L39`):** Thiếu các security headers cơ bản (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy` cho HTML).
2. **[Cần cải thiện] Lộ toàn bộ SĐT khách hàng ở API nhân viên & không có cơ chế hủy/thu hồi `X-Staff-Key`:** `ANYEN_STAFF_KEY` chỉ là 1 khóa tĩnh dùng chung suốt phiên (lưu dạng plain-text tại `%TEMP%\AnYen-backend-<Port>\staff-key.txt` khi chạy `run.ps1`), không có phân quyền Quản lý vs Nhân viên hay audit log người thao tác (`LICH_SU_HOA_DON`).
3. **[Tối ưu thêm] Kiểm tra chống XSS ở `backend/src/main/resources/web/`:** Các file `app.js`, `booking.js`, `staff.js` đều dùng `textContent` và `document.createElement` (tốt, không bị DOM XSS). Phía controller kiểm tra `MessageDigest.isEqual` (constant-time comparison, tốt, chống timing attack cho `X-Staff-Key`) và giới hạn body `4096` bytes (`L56-L57`, tốt).

#### Hiệu năng
1. **[Cần cải thiện] Khóa đồng bộ thô (`synchronized`) & quét tuyến tính `O(N)` trong `ReservationRepository` (`L11-L25`):** Mọi thao tác đọc (`list`, `find`) và ghi (`reserve`, `confirm`) cùng tranh chấp một monitor lock `this`; `reserve` và `availability` đều duyệt toàn bộ danh sách đơn trong RAM. Nếu kết hợp với UI `booking.js`/`staff.js` poll mỗi 4 giây, khi dữ liệu tăng lớn sẽ gây nghẽn lock.
2. **[Tối ưu thêm] `Server.java` (`L24-L25`, `L35`):** Đọc file tĩnh từ classpath (`in.readAllBytes()`) mỗi lần request thay vì cache trong bộ nhớ (hoặc thiết lập ETag nếu bật cache); dùng `Executors.newVirtualThreadPerTaskExecutor()` tốt cho I/O đồng thời nhưng không giới hạn số lượng request tối đa.

---

### 6. Đề xuất tái cấu trúc cho Backend & `backend-reservations.cjs`

#### Code mẫu tái cấu trúc `ReservationController.java` (Regex UUID chuẩn, bắt lỗi an toàn & security headers)

```java
private static final Pattern UUID_PATH = Pattern.compile(
    "^/api/(?:receipts|staff/confirm)/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$"
);

private static void send(HttpExchange x, int status, Object data) throws IOException {
    byte[] bytes = Json.encode(data).getBytes(StandardCharsets.UTF_8);
    var headers = x.getResponseHeaders();
    headers.set("Content-Type", "application/json; charset=utf-8");
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    x.sendResponseHeaders(status, bytes.length);
    x.getResponseBody().write(bytes);
}

// Trong handle(HttpExchange x):
try {
    // ... auth & X-AnYen-Request (nên chặn mọi method ghi != GET/HEAD nếu thiếu header) ...
    var matcher = UUID_PATH.matcher(path);
    if (matcher.matches()) {
        UUID id = UUID.fromString(matcher.group(1));
        if (path.startsWith("/api/receipts/") && "GET".equals(method)) {
            Reservation row = service.receipt(id);
            if (row == null) send(x, 404, Map.of("error", "Phiếu không còn trong phiên máy chủ này."));
            else send(x, 200, view(row));
            return;
        }
        if (path.startsWith("/api/staff/confirm/") && "POST".equals(method)) {
            Reservation row = service.confirm(id);
            if (row == null) send(x, 404, Map.of("error", "Phiếu không còn trong phiên máy chủ này."));
            else send(x, 200, view(row));
            return;
        }
    }
    // ...
} catch (IllegalArgumentException e) {
    send(x, 400, Map.of("error", e.getMessage() != null ? e.getMessage() : "Dữ liệu không hợp lệ."));
} catch (IllegalStateException e) {
    send(x, 409, Map.of("error", e.getMessage()));
} catch (Exception e) {
    send(x, 500, Map.of("error", "Lỗi máy chủ nội bộ."));
} finally {
    x.close();
}
```

#### Code mẫu tái cấu trúc `Json.java` (Chống `NaN`/`Infinity` & `null` key)

```java
public static String encode(Object value) {
    if (value == null) return "null";
    if (value instanceof Map<?, ?> m) {
        return m.entrySet().stream()
            .filter(e -> e.getKey() != null)
            .map(e -> encode(String.valueOf(e.getKey())) + ":" + encode(e.getValue()))
            .collect(Collectors.joining(",", "{", "}"));
    }
    if (value instanceof Collection<?> c) {
        return c.stream().map(Json::encode).collect(Collectors.joining(",", "[", "]"));
    }
    if (value instanceof Double d && (!Double.isFinite(d))) return "null";
    if (value instanceof Float f && (!Float.isFinite(f))) return "null";
    if (value instanceof Number || value instanceof Boolean) return value.toString();
    var out = new StringBuilder("\"");
    String s = value.toString();
    for (int i = 0; i < s.length(); i++) {
        char ch = s.charAt(i);
        if (ch == '"' || ch == '\\') out.append('\\').append(ch);
        else if (ch < 32) out.append(String.format("\\u%04x", (int) ch));
        else out.append(ch);
    }
    return out.append('"').toString();
}
```

---

## Phần B. Tổng hợp Bảng Lỗi Ưu Tiên Toàn Dự Án (Lượt 1 + Lượt 2 + Lượt 3)

| Mức độ ưu tiên | Nhóm / Module | Vị trí cụ thể | Mô tả vấn đề & Tác động |
|---|---|---|---|
| **[Nghiêm trọng]** | Dữ liệu & Bảo mật | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L756), [L816](../../frontend/src/js/data/anyen-db.js#L816), [login.js](../../frontend/src/js/pages/login.js#L131-L160), [admin.js](../../frontend/src/js/pages/admin.js#L99-L100) | Lưu mật khẩu tài khoản mới dạng plain-text trong `mat_khau_ma_hoa`, điền mật khẩu lên input DOM (lộ qua nút `"Hiện"`) và xuất thẳng ra clipboard/console trên trang công khai `login.html` (`copyRegisteredSql`). |
| **[Nghiêm trọng]** | Phân quyền (RBAC) | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L706), [L852](../../frontend/src/js/data/anyen-db.js#L852), [L898](../../frontend/src/js/data/anyen-db.js#L898), [L1194](../../frontend/src/js/data/anyen-db.js#L1194) | `getRoleGroup` trả mặc định `'STAFF'` cho vai trò mới không khớp tên cố định (leo thang đặc quyền); `addOrUpdateOrderItem` không kiểm tra quyền; `getVisibleRowsForTable` trả tham chiếu gốc và không khớp `getAllowedEntitiesForRole('STAFF')`. |
| **[Nghiêm trọng]** | Tính toàn vẹn Hóa đơn | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L1083), [L1113](../../frontend/src/js/data/anyen-db.js#L1113), [admin.js](../../frontend/src/js/pages/admin.js#L1652-L1702) | Có thể ghi đè `phuong_thuc` trên hóa đơn `'Đã thanh toán'` nếu truyền cùng trạng thái; `handleEntityFormSubmit` trong `admin.js` cho phép sửa trực tiếp `HOA_DON` và `CHI_TIET_HOA_DON` đã thanh toán/hủy nếu không đổi trường `trang_thai`, và tính điểm thưởng theo `tong_thanh_toan` nhập tay trước khi tính lại tiền. |
| **[Nghiêm trọng]** | Xung đột lịch qua nửa đêm | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L1272-L1283) (xem thêm [kiểm thử hai lỗi](../TASKS.md#bao-cao-kiem-tra-code)) | `activeTableInvoice` chỉ lọc cùng `ngay_dat`, bỏ lọt xung đột dưới 120 phút qua nửa đêm (`23:30` hôm nay và `00:15` hôm sau); `NaN` giờ làm bỏ qua kiểm tra trùng. *(Backend Java đã xử lý đúng bằng `LocalDateTime`, nhưng Frontend `AnyenDB` vẫn lỗi).* |
| **[Nghiêm trọng]** | ID & Tài khoản mẫu | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L10), [L669-L674](../../frontend/src/js/data/anyen-db.js#L669-L674), [L1669-L1671](../../frontend/src/js/data/anyen-db.js#L1669-L1671) (xem [kiểm thử hai lỗi](../TASKS.md#bao-cao-kiem-tra-code)) | Xóa tài khoản mẫu ID 6 khiến `getNextId` cấp lại ID 6 cho hội viên mới đăng ký -> `isSeedAccount` nhận nhầm là tài khoản mẫu và ẩn khỏi danh sách hội viên mới / xuất SQL. |
| **[Nghiêm trọng]** | Voucher & Tạo đơn | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L960-L1023), [L1439-L1475](../../frontend/src/js/data/anyen-db.js#L1439-L1475), [admin.js](../../frontend/src/js/pages/admin.js#L597-L767) | Giảm món dưới `minOrder` không nhả `voucher_id`; `applyInvoiceVoucher` so sánh phân biệt hoa/thường và không có giao diện gọi trên `admin.js`; nhân viên tạo đơn bằng SĐT hội viên bị lỗi voucher; user `CUSTOMER` chưa có `KHACH_HANG` bị gắn `tai_khoan_id: null` nếu nhập SĐT. |
| **[Nghiêm trọng]** | Tra cứu & IDOR khách | [booking.js](../../frontend/src/js/pages/booking.js#L172-L249), [L606-L640](../../frontend/src/js/pages/booking.js#L606-L640), [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L1097-L1104), [L1557-L1578](../../frontend/src/js/data/anyen-db.js#L1557-L1578) | Tra cứu bằng SĐT trên thiết bị khác (thiếu `BookingReceipt`) bị ẩn hết thông tin bàn/món/nút hủy; ngược lại, gọi thêm món tại bàn hoặc hủy đơn chỉ cần SĐT mà không yêu cầu `ma_dat_ban` (lỗi IDOR). |
| **[Nghiêm trọng]** | Runtime & Storage | [anyen-db.js](../../frontend/src/js/data/anyen-db.js#L588), [L649](../../frontend/src/js/data/anyen-db.js#L649), [L680](../../frontend/src/js/data/anyen-db.js#L680), [L953](../../frontend/src/js/data/anyen-db.js#L953), [L1553](../../frontend/src/js/data/anyen-db.js#L1553) | `crypto.randomUUID()` lỗi khi chạy HTTP IP mạng LAN; `saveDB()` nuốt lỗi `QuotaExceededError` im lặng; các hàm auth đọc/ghi `localStorage` không bọc `try/catch`; `lookupBooking` crash nếu `ma_dat_ban` thiếu. |
| **[Nghiêm trọng]** | Hiệu năng & Bảo mật Media | [anyen-music.js](../../frontend/src/js/media/anyen-music.js#L230-L316), [L660-L671](../../frontend/src/js/media/anyen-music.js#L660-L671), [L1538-L1553](../../frontend/src/js/media/anyen-music.js#L1538-L1553) | Vòng lặp `requestAnimationFrame` chạy 60fps vĩnh viễn kể cả khi tạm dừng/đóng dock kết hợp phép tính metaball per-pixel nặng CPU; `parseFLAC` không kiểm tra biên buffer & không lọc whitelist MIME ảnh (`Blob`). |
| **[Cần cải thiện]** | Đồng bộ giao diện & Nghiệp vụ | [admin.js](../../frontend/src/js/pages/admin.js#L274-L298), [L553](../../frontend/src/js/pages/admin.js#L553), [L1360](../../frontend/src/js/pages/admin.js#L1360), [anyen-ui.js](../../frontend/src/js/ui/anyen-ui.js#L69-L75) | Sơ đồ bàn hiển thị đơn ngày mai nhưng badge bàn chỉ tính `today`; Progress Stepper thiếu bước `'Đã xác nhận'`; `Đã xác nhận` và `Đang phục vụ` dùng chung badge đỏ `rose`; `openNewBookingModal` không lọc khu vực ngừng phục vụ; `admin.js` và `login.js` thiếu `storage` listener. |
| **[Cần cải thiện]** | Trải nghiệm & Kiểm tra Đặt bàn | [booking.js](../../frontend/src/js/pages/booking.js#L283-L296), [L356](../../frontend/src/js/pages/booking.js#L356), [L719-L735](../../frontend/src/js/pages/booking.js#L719-L735), [dat-ban.html](../../dat-ban.html#L71-L84) | Không đặt `min` ngày hôm nay và không ẩn giờ đã qua trong ngày; cho chọn bàn nhỏ hơn số khách; giữ món đã tạm ngưng trong `cart`; `storage` event xóa nội dung ô tra cứu đang gõ; `applyHashRoute` bỏ sót `#step-menu`. |
| **[Cần cải thiện]** | Bảo mật & A11y UI / Media | [anyen-ui.js](../../frontend/src/js/ui/anyen-ui.js#L95), [L218-L271](../../frontend/src/js/ui/anyen-ui.js#L218-L271), [anyen-music.js](../../frontend/src/js/media/anyen-music.js#L1090-L1098), [L1156](../../frontend/src/js/media/anyen-music.js#L1156), [L1386](../../frontend/src/js/media/anyen-music.js#L1386), [anyen-models.js](../../frontend/src/js/media/anyen-models.js#L5-L12) | `renderDishVisual` cho phép mọi `data:` URI; `openConfirmDialog` thiếu a11y, `Escape` và null-guard; `anyen-music.js` rò rỉ `blob:` URL ảnh bìa, cướp click toàn trang sau `NotAllowedError`, kéo thả file không mở dock; `anyen-models.js` thiếu `script.onerror` và giữ 3.27 MB trong RAM. |
| **[Cần cải thiện]** | Backend Java & Kiến trúc | [Server.java](../../backend/src/main/java/vn/anyen/Server.java#L24-L25), [ReservationController.java](../../backend/src/main/java/vn/anyen/controller/ReservationController.java#L50-L70), [ReservationService.java](../../backend/src/main/java/vn/anyen/service/ReservationService.java#L24-L41), [ReservationRepository.java](../../backend/src/main/java/vn/anyen/repository/ReservationRepository.java#L8-L25), [Json.java](../../backend/src/main/java/vn/anyen/util/Json.java#L9-L12) | Thiếu check `getResourceAsStream == null`; regex UUID từ chối chữ hoa nhưng lọt chuỗi dấu `-`; thiếu `500` JSON fallback & security headers; `arrival` từ chối `HH:mm:ss`; `Json` lỗi với `NaN`/`Infinity`/`null` key; `Repository` chỉ lưu RAM và thiếu API hủy/check-in/thanh toán và kết nối với 11 bảng `AnyenDB`. |
| **[Cần cải thiện]** | Kiểm thử (Tests) | [check-reservations.cjs](../../tests/check-reservations.cjs#L11-L20), [L99-L125](../../tests/check-reservations.cjs#L99-L125), [backend-reservations.cjs](../../tests/backend-reservations.cjs#L11-L45) | `check-reservations.cjs` assert trên instance `api` cũ sau reload (`L125`), bypass `api.login()`, thiếu test RBAC / `addOrUpdateOrderItem` / `deleteRecord` / `anyen-ui.js`; `backend-reservations.cjs` gộp 1 test duy nhất, thiếu timeout guard cho tiến trình con và thiếu test `403`, `413`, `pending` table status, `GET /api/staff/reservations`. |
| **[Tối ưu thêm]** | Dọn code thừa & Hiệu năng | [anyen-db.js](../../frontend/src/js/data/anyen-db.js), [anyen-ui.js](../../frontend/src/js/ui/anyen-ui.js), [admin.js](../../frontend/src/js/pages/admin.js), [booking.js](../../frontend/src/js/pages/booking.js), [anyen-music.js](../../frontend/src/js/media/anyen-music.js), [pom.xml](../../backend/pom.xml) | Loại bỏ biến/tham số/nhánh/icon chết (`preferredStatus`, 5 icon không dùng trong `ICONS`, `MINT`/`TEAL` trong `MusCore`, `customers`/`store` thừa trong `admin.js`, hàm trùng trong `booking.js`); bỏ ghi `localStorage` 2–3 lần liên tiếp; index bảng bằng `Map`; tách module `anyen-music.js` và biên dịch `vm.Script` một lần trong test. |
