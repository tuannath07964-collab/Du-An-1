# Luồng đặt bàn SQL Server và API

## Mục tiêu và ranh giới

Tài liệu mô tả API đặt bàn, bảng điều phối tổng hợp hôm nay và tài khoản hội viên. SQL Server là nguồn dữ liệu chuẩn; frontend không lưu đặt bàn, mã đặt bàn, tài khoản hội viên, điểm hoặc ví voucher trong `localStorage`. Phiên hội viên chỉ giữ Bearer token trong `sessionStorage` của tab.

Gọi món, thanh toán và dữ liệu quản trị vẫn thuộc phạm vi riêng, chưa được chuyển đổi bởi các API dưới đây.

## Đối chiếu schema hiện có

Flyway V1 đã có các thực thể cần cho luồng đặt bàn:

- `BAN` và `KHU_VUC`: mã bàn, sức chứa, khu vực và trạng thái phục vụ.
- `KHACH_HANG`: thông tin người liên hệ; `HOA_DON.khach_hang_id` hiện bắt buộc, vì vậy đặt bàn khách vãng lai phải tạo hồ sơ khách trong cùng transaction.
- `HOA_DON`: `ban_id`, `ma_dat_ban`, tên/số điện thoại liên hệ, ngày/giờ, số khách và trạng thái.
- `LICH_SU_HOA_DON`: lưu các lần đổi trạng thái.
- `IDEMPOTENCY_REQUEST`: bảng hỗ trợ idempotency tổng quát.

V1 có khóa ngoại, giới hạn số khách/trạng thái, mã đặt bàn duy nhất, index theo bàn/ngày/giờ/trạng thái và index tra cứu số điện thoại/mã. V4 bổ sung `HOA_DON.ma_cu` để tương thích dữ liệu mã cũ; luồng mới dùng `ma_dat_ban` UUID và không cần cột legacy này.

**Kết luận schema:** V1–V4 đã có các bảng tài khoản, vai trò khách hàng, hồ sơ/điểm khách hàng, voucher, ví voucher và phiên đăng nhập cần cho API hội viên; V5 thêm index tra cứu ví voucher. Không cần thêm cột hay chỉnh sửa V1–V4. Cơ chế đặt hiện tại dùng UUID xác định từ `Idempotency-Key` làm `ma_dat_ban` duy nhất; transaction kiểm tra bản ghi đã tạo để trả lại cùng kết quả hoặc từ chối nếu payload khác. Bảng idempotency tổng quát hiện chưa được luồng đặt bàn sử dụng.

## Quy tắc nghiệp vụ

- Thời gian được hiểu theo `Asia/Ho_Chi_Minh`; giờ đến phải ở tương lai.
- Một lượt giữ bàn kéo dài 120 phút; hai khoảng chạm biên đúng 120 phút không bị xem là trùng.
- Chỉ bàn đang phục vụ và đủ sức chứa mới được trả là khả dụng.
- Yêu cầu đặt bàn chạy trong transaction SQL với khóa/isolaton chống hai request đồng thời chiếm cùng bàn.
- Khách vãng lai cần cung cấp mã đặt bàn và đúng số điện thoại đã chuẩn hóa để tra cứu/hủy.
- Chỉ đơn `Chờ xác nhận` được hủy. Cập nhật trạng thái và ghi lịch sử nằm trong cùng transaction.
- Hủy lặp lại cùng đơn sau khi đã hủy trả trạng thái hiện tại mà không ghi thêm lịch sử.
- Không trả số điện thoại trong response tra cứu. Không dùng số điện thoại trong URL.

## API

Base path: `/api`. Body JSON dùng UTF-8. Request ghi phải gửi `X-AnYen-Request: 1`; tạo đặt bàn phải gửi thêm `Idempotency-Key` (16–128 ký tự `[A-Za-z0-9._:-]`).

Lỗi có dạng:

```json
{
  "error": "Thông báo ngắn, không chứa dữ liệu nhạy cảm",
  "code": "MACHINE_READABLE_CODE",
  "correlationId": "uuid"
}
```

### 1. Lấy bàn khả dụng

`GET /api/tables?date=2026-12-10&time=19:00&guests=4`

Response `200`:

```json
[
  {
    "code": "B01",
    "capacity": 4,
    "zone": "Sảnh Thủy Mộc",
    "zoneId": 1,
    "status": "free",
    "suitableForGuests": true
  },
  {
    "code": "B02",
    "capacity": 2,
    "zone": "Sảnh Thủy Mộc",
    "zoneId": 1,
    "status": "pending",
    "suitableForGuests": false
  }
]
```

`status`: `free`, `pending`, hoặc `confirmed`. Bàn bảo trì/khu vực ngừng phục vụ không được trả trong danh sách. Khi gửi `guests`, mỗi bàn có thêm `suitableForGuests`; danh sách vẫn bao gồm bàn không đủ sức chứa để giao diện giải thích lý do không chọn được.

HTTP lỗi: `400 INVALID_QUERY`; `429 RATE_LIMITED` (mặc định 120 yêu cầu/phút); `503 DATABASE_UNAVAILABLE`.

### 2. Tạo đặt bàn

`POST /api/reservations`

```http
Content-Type: application/json
X-AnYen-Request: 1
Idempotency-Key: 2f73ab23-5715-4db4-bcd6-f801cd987401
```

```json
{
  "date": "2026-12-10",
  "time": "19:00",
  "guests": 4,
  "table": "B01",
  "name": "Nguyễn An",
  "phone": "+84901111222",
  "note": "Xin bàn yên tĩnh"
}
```

`table` có thể bỏ trống để hệ thống tự chọn bàn nhỏ nhất còn phù hợp. `note` là tùy chọn.

Response `201`:

```json
{
  "receipt": "0cf2f5ee-85ed-5e4d-bb7e-a078ab8996d8",
  "table": "B01",
  "arrival": "2026-12-10T19:00",
  "guests": 4,
  "status": "pending"
}
```

Gửi lại cùng key và cùng payload trả cùng mã đặt bàn. Dùng lại key cho payload khác trả `409 IDEMPOTENCY_CONFLICT`.

HTTP lỗi: `400 VALIDATION_ERROR`; `403 INVALID_REQUEST`; `409 TABLE_UNAVAILABLE` hoặc `IDEMPOTENCY_CONFLICT`; `413 REQUEST_TOO_LARGE`; `415 UNSUPPORTED_MEDIA_TYPE`; `429 RATE_LIMITED`; `503 DATABASE_UNAVAILABLE`.

### 3. Tra cứu đặt bàn

`POST /api/reservations/lookup`

```json
{
  "receipt": "0cf2f5ee-85ed-5e4d-bb7e-a078ab8996d8",
  "phone": "0901111222"
}
```

Response `200`:

```json
{
  "receipt": "0cf2f5ee-85ed-5e4d-bb7e-a078ab8996d8",
  "name": "Nguyễn An",
  "table": "B01",
  "arrival": "2026-12-10T19:00",
  "guests": 4,
  "status": "pending"
}
```

Mã không tồn tại và thông tin xác minh không khớp đều trả cùng lỗi để hạn chế dò mã.

HTTP lỗi: `400 VALIDATION_ERROR`; `403 INVALID_REQUEST`; `404 BOOKING_NOT_FOUND`; `413 REQUEST_TOO_LARGE`; `415 UNSUPPORTED_MEDIA_TYPE`; `429 RATE_LIMITED`; `503 DATABASE_UNAVAILABLE`.

### 4. Hủy đặt bàn

`POST /api/reservations/{receipt}/cancel`

```json
{
  "phone": "0901111222"
}
```

Response `200`:

```json
{
  "receipt": "0cf2f5ee-85ed-5e4d-bb7e-a078ab8996d8",
  "status": "cancelled"
}
```

HTTP lỗi: `400 VALIDATION_ERROR`; `404 BOOKING_NOT_FOUND`; `409 CANCELLATION_NOT_ALLOWED`; `403 INVALID_REQUEST`; `413 REQUEST_TOO_LARGE`; `415 UNSUPPORTED_MEDIA_TYPE`; `429 RATE_LIMITED`; `503 DATABASE_UNAVAILABLE`.

### 5. Bảng điều phối tổng hợp hôm nay

`GET /api/tables/today`

Response `200` chỉ chứa số liệu cộng gộp theo bàn; không trả tên, số điện thoại, email, mã phiếu hoặc giờ đến:

```json
{
  "date": "2026-12-05",
  "summary": {
    "reservations": 8,
    "pending": 2,
    "busy": 3,
    "guests": 24
  },
  "tables": [
    {
      "code": "B01",
      "zone": "Sảnh Thủy Mộc",
      "capacity": 4,
      "status": "confirmed",
      "reservations": 1,
      "guests": 3
    }
  ]
}
```

`status`: `free`, `pending`, `confirmed`, `serving`, `maintenance`, hoặc `unavailable`. `busy` đếm bàn đã xác nhận/đang phục vụ. HTTP lỗi: `429 RATE_LIMITED`; `503 DATABASE_UNAVAILABLE`.

### 6. Đăng ký hội viên

`POST /api/members/register` (cần `X-AnYen-Request: 1`)

```json
{
  "name": "Nguyễn An",
  "phone": "0901111222",
  "email": "an@example.com",
  "password": "matkhau-it-nhat-8"
}
```

Tên dài 2–150 ký tự; số điện thoại được chuẩn hóa về 10 chữ số Việt Nam; mật khẩu dài 8–128 ký tự. Email được chuẩn hóa chữ thường. Mật khẩu lưu bằng PBKDF2-HMAC-SHA256 (210.000 vòng). Tài khoản, hồ sơ khách nhận 50 điểm chào mừng và phiên đăng nhập được tạo trong cùng transaction.

Response `201` trả Bearer token một lần cùng hồ sơ:

```json
{
  "token": "token-bearer",
  "member": {
    "id": 42,
    "name": "Nguyễn An",
    "email": "an@example.com",
    "points": 50,
    "vouchers": []
  }
}
```

HTTP lỗi: `400 VALIDATION_ERROR`; `403 INVALID_REQUEST`; `409 EMAIL_ALREADY_REGISTERED`; `413 REQUEST_TOO_LARGE`; `415 UNSUPPORTED_MEDIA_TYPE`; `429 RATE_LIMITED`; `503 DATABASE_UNAVAILABLE`.

### 7. Đăng nhập và ví hội viên

`POST /api/members/login` (cần `X-AnYen-Request: 1`)

```json
{"email":"an@example.com","password":"matkhau-it-nhat-8"}
```

Response `200` có cùng dạng `{ "token": "...", "member": { ... } }` như đăng ký. Không tiết lộ liệu email có tồn tại hay không khi xác thực thất bại. HTTP lỗi: `400 VALIDATION_ERROR`; `401 INVALID_CREDENTIALS`; `403 INVALID_REQUEST`; `429 RATE_LIMITED`; `503 DATABASE_UNAVAILABLE`.

`GET /api/members/me` (header `Authorization: Bearer <token>`) trả hồ sơ mới nhất, điểm và toàn bộ ví voucher. Mỗi voucher gồm `code`, `description`, `type`, `value`, `minimumOrder`, `pointsCost`, `used`, `active`, `available`, `receivedAt`. Không có Bearer token hợp lệ trả `401 UNAUTHORIZED`. Phiên hết hạn sau 8 giờ.

`POST /api/members/logout` cần `X-AnYen-Request: 1` và `Authorization: Bearer <token>`. Response `200` là `{"ok":true}`; phiên bị thu hồi phía SQL Server. Token chỉ được lưu trong `sessionStorage` theo tab và bị xóa khi đăng xuất.

## Trạng thái triển khai

Frontend trang chủ lấy bảng điều phối từ `GET /api/tables/today`; `login.html` dùng các API hội viên trên và không nạp `AnyenDB` hoặc tài khoản mẫu. Cần cấu hình SQL Server để đăng ký/đăng nhập và các giao diện nghiệp vụ chấp nhận API. Kiểm thử bộ nhớ không thay thế kiểm thử transaction, rollback, migration hoặc độ bền sau restart trên SQL Server.
