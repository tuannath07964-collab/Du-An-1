# Runbook vận hành SQL Server

Hướng dẫn này áp dụng cho backend An Yên hiện tại: Java 25, SQL Server, Flyway V1–V6 và API HTTP. Các bước restore có thể ghi đè dữ liệu; chỉ người vận hành được ủy quyền mới thực hiện, sau khi xác nhận chính xác server, database đích và bản backup.

## 1. Nguyên tắc an toàn

- Dùng SQL Server/database riêng theo môi trường. Không dùng database CI/demo làm production.
- Đặt `ANYEN_REQUIRE_DATABASE=true` ở môi trường cần SQL; nếu thiếu cấu hình, server phải dừng thay vì chạy memory fallback.
- Cấp tài khoản runtime quyền tối thiểu cần cho API. Nên dùng riêng `ANYEN_MIGRATION_USER` và `ANYEN_MIGRATION_PASSWORD`; phải cấu hình cả hai hoặc bỏ trống cả hai.
- Lưu secrets trong secret manager/biến môi trường được bảo vệ, không ghi vào Git, ticket, log, shell history hay tham số lệnh được chia sẻ.
- Không chạy `DROP DATABASE`, `RESTORE ... WITH REPLACE`, `flyway clean` hoặc sửa `flyway_schema_history` như bước xử lý tự động.
- Bảo vệ file `.bak` và dữ liệu hội viên theo chính sách truy cập/retention của tổ chức.

## 2. Cấu hình và khởi động

Đặt các biến môi trường backend trước khi chạy:

```powershell
$env:ANYEN_DB_URL = 'jdbc:sqlserver://localhost:1433;databaseName=AnYen;encrypt=true;trustServerCertificate=true'
$env:ANYEN_DB_USER = '<runtime-user>'
$env:ANYEN_DB_PASSWORD = '< lấy từ secret manager >'
$env:ANYEN_REQUIRE_DATABASE = 'true'
$env:ANYEN_MIGRATION_USER = '<migration-user>'
$env:ANYEN_MIGRATION_PASSWORD = '< lấy từ secret manager >'
```

Backend dùng Maven/Flyway áp dụng migration trước khi mở HTTP listener. Build và chạy bằng JDK 25:

```powershell
mvn -B -f backend/pom.xml clean package
java -jar backend/target/reservation-server-0.1.0.jar 8081
```

Server hiện bind `127.0.0.1`; không coi đây là cấu hình triển khai public/reverse-proxy hoàn chỉnh. Kiểm tra cấu hình network trước khi vận hành từ máy khác.

Với SQL Server dev container trong repo, đặt `ANYEN_SQL_SA_PASSWORD` ngoài source rồi chạy `docker compose up -d sqlserver`. `docker-compose.yml` gắn volume `anyen_sql_data`; không xóa volume khi cần giữ database.

## 3. Health và readiness

### Kiểm tra nhanh bằng PowerShell

```powershell
Invoke-RestMethod http://127.0.0.1:8081/api/health
Invoke-RestMethod http://127.0.0.1:8081/api/ready
```

- `/api/health` là **liveness**: HTTP process phản hồi. Endpoint này không kiểm tra database.
- `/api/ready` là **readiness**: trong SQL mode, trả HTTP 200 khi connection kiểm tra được; trả HTTP 503 nếu SQL không khỏe. Body có `database: "sqlserver"`.
- `database: "memory-fallback"` là demo RAM, không phải xác nhận database nghiệp vụ sẵn sàng. Môi trường cần SQL phải đặt `ANYEN_REQUIRE_DATABASE=true`.
- Backend hiện chạy trên loopback; nếu kiểm tra từ host khác, lỗi kết nối mạng không đồng nghĩa endpoint hoặc database lỗi.

Probe bằng `curl` nếu có:

```powershell
curl.exe -i http://127.0.0.1:8081/api/health
curl.exe -i http://127.0.0.1:8081/api/ready
```

Ghi lại HTTP status, `X-Correlation-ID` (nếu có) và thời điểm lỗi khi mở incident. Không gửi token, mật khẩu, SĐT đầy đủ hoặc mã phiếu cho log công khai.

## 4. Backup SQL Server

Tạo backup nhất quán trước migration có rủi ro, import dữ liệu, thay đổi hạ tầng, và theo lịch backup đã được tổ chức phê duyệt. Backup cần lưu ngoài volume/database server, mã hóa khi lưu/chuyển, giới hạn quyền đọc và kiểm tra phục hồi định kỳ. `COPY_ONLY` tránh ảnh hưởng chuỗi differential backup thông thường.

### SQL Server truy cập được bằng `sqlcmd`

Đường dẫn `DISK` là đường dẫn **trên máy SQL Server**; thư mục phải tồn tại và service account SQL Server phải có quyền ghi. Dùng Windows Integrated Authentication nếu có:

```powershell
$backupOnSqlServer = 'D:\SqlBackups\AnYen_20261205_0900.bak'
sqlcmd -S '<server>\<instance>' -E -b -Q "BACKUP DATABASE [AnYen] TO DISK=N'$backupOnSqlServer' WITH COPY_ONLY, COMPRESSION, CHECKSUM, STATS=10"
if ($LASTEXITCODE -ne 0) { throw 'SQL backup failed.' }
sqlcmd -S '<server>\<instance>' -E -b -Q "RESTORE VERIFYONLY FROM DISK=N'$backupOnSqlServer' WITH CHECKSUM"
if ($LASTEXITCODE -ne 0) { throw 'SQL backup verification failed.' }
```

Với SQL Authentication, bỏ `-E`, thêm `-U '<backup-operator>'` và nhập mật khẩu ở prompt của `sqlcmd`; không truyền mật khẩu qua `-P` trong lịch sử lệnh.

### SQL Server Docker Compose trong repo

Backup đặt trong volume SQL tạm thời rồi copy ra nơi lưu backup được bảo vệ:

```powershell
$container = (docker compose ps -q sqlserver).Trim()
if (-not $container) { throw 'SQL Server service is not running.' }
$backupName = 'AnYen_20261205_0900.bak'
docker compose exec -T sqlserver mkdir -p /var/opt/mssql/backups
$backupSql = "BACKUP DATABASE [AnYen] TO DISK=N'/var/opt/mssql/backups/$backupName' WITH COPY_ONLY, COMPRESSION, CHECKSUM, STATS=10"
$backupCommand = 'SQLCMDPASSWORD="$MSSQL_SA_PASSWORD" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q "' + $backupSql + '"'
docker compose exec -T sqlserver bash -lc $backupCommand
if ($LASTEXITCODE -ne 0) { throw 'SQL backup failed.' }
$verifySql = "RESTORE VERIFYONLY FROM DISK=N'/var/opt/mssql/backups/$backupName' WITH CHECKSUM"
$verifyCommand = 'SQLCMDPASSWORD="$MSSQL_SA_PASSWORD" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q "' + $verifySql + '"'
docker compose exec -T sqlserver bash -lc $verifyCommand
if ($LASTEXITCODE -ne 0) { throw 'SQL backup verification failed.' }
New-Item -ItemType Directory -Force -Path '.\backups' | Out-Null
docker cp "${container}:/var/opt/mssql/backups/$backupName" ".\backups\$backupName"
if ($LASTEXITCODE -ne 0) { throw 'Could not copy the backup out of the SQL container.' }
```

Chuyển file từ `.\backups` sang kho backup được bảo vệ; thư mục local trong repo không phải kho lưu trữ an toàn. Không commit file backup.

## 5. Restore và kiểm chứng

### Restore thử vào database mới (khuyến nghị)

1. Chọn backup đúng môi trường; xác minh checksum/`RESTORE VERIFYONLY`, thời điểm, kích thước và quyền truy cập.
2. Phục hồi vào database riêng như `AnYen_RestoreCheck`, không ghi đè database đang phục vụ.
3. Dùng `RESTORE FILELISTONLY` để lấy chính xác logical file names; không đoán tên logical file.
4. Chọn file path hợp lệ trên SQL Server. Ví dụ Docker SQL Server dùng `/var/opt/mssql/data/`; SQL Server cài trực tiếp dùng thư mục data của instance.

Ví dụ truy vấn file list:

```sql
RESTORE FILELISTONLY
FROM DISK = N'/var/opt/mssql/backups/AnYen_20261205_0900.bak';
```

Thay `<data-logical-name>` / `<log-logical-name>` bằng kết quả thực tế:

```sql
RESTORE DATABASE [AnYen_RestoreCheck]
FROM DISK = N'/var/opt/mssql/backups/AnYen_20261205_0900.bak'
WITH MOVE N'<data-logical-name>' TO N'/var/opt/mssql/data/AnYen_RestoreCheck.mdf',
     MOVE N'<log-logical-name>' TO N'/var/opt/mssql/data/AnYen_RestoreCheck_log.ldf',
     CHECKSUM, RECOVERY, STATS=10;
```

Sau restore:

- Kiểm tra `DBCC CHECKDB(N'AnYen_RestoreCheck') WITH NO_INFOMSGS`.
- Kiểm tra bảng `dbo.flyway_schema_history`, trạng thái migration và dữ liệu trọng yếu.
- Dùng bản build phù hợp, trỏ `ANYEN_DB_URL` vào database restore trong môi trường cô lập và kiểm tra `/api/health`, `/api/ready`, đăng nhập/quyền và một số luồng đọc nghiệp vụ.
- Ghi lại thời gian restore, backup ID/tệp, người thực hiện, kết quả và chênh lệch.

### Restore vào database đang vận hành

Chỉ làm theo quy trình incident/change được phê duyệt. Dừng/đóng writes của ứng dụng, xác nhận tên server + database lần nữa, bảo toàn bản backup hiện trạng của database đích trước restore, thông báo downtime và có người thứ hai rà soát lệnh. Không chạy lệnh `WITH REPLACE` dưới đây như lệnh mẫu tự động. Ưu tiên phục hồi sang database mới rồi chuyển kết nối theo kế hoạch có rollback.

## 6. Flyway và lỗi migration

Flyway chạy khi backend khởi động, dùng thư mục `classpath:db/migration`; repository hiện có migration V1–V6. Theo nguyên tắc, không sửa migration đã được áp dụng; thêm migration mới cho thay đổi schema. Migration user là tùy chọn nhưng `ANYEN_MIGRATION_USER` và `ANYEN_MIGRATION_PASSWORD` phải được cấu hình cùng nhau.

Khi server không khởi động do migration:

1. Dừng rollout/restart lặp lại; giữ nguyên log đầy đủ từ lần khởi động lỗi, SQLState, tên migration và correlation/context.
2. Kiểm tra SQL Server reachable, đúng database/catalog, credentials/permissions và disk space. Đừng thay đổi database khác để “thử”.
3. Đọc migration bị lỗi và kiểm tra trạng thái thực tế của schema trước khi chạy lại. Không xóa/sửa trực tiếp `flyway_schema_history`; không chạy `flyway clean`.
4. Chỉ đọc history bằng truy vấn:

```sql
SELECT installed_rank, version, description, type, script, checksum,
       installed_on, execution_time, success
FROM dbo.flyway_schema_history
ORDER BY installed_rank;
```

5. Nếu migration thất bại hoặc checksum lệch, dừng thao tác trên database đích. Chụp backup trước mọi can thiệp; tái hiện trên restore/database cô lập, xác định migration nào đã commit và migration nào còn thiếu.
6. Với migration transactional bị rollback hoàn toàn, chỉ retry sau khi xác nhận schema không bị áp dở và lỗi gốc đã được sửa theo quy trình release. Với DDL không transactional hoặc trạng thái không rõ, phục hồi từ backup hoặc dùng migration sửa tiếp theo đã review; không giả định Flyway tự rollback mọi lệnh SQL Server.
7. Không chạy `flyway repair` trừ khi DBA/owner phê duyệt, đã so sánh schema với migration, có backup kiểm chứng và ghi rõ lý do/checksum. `repair` cập nhật metadata, không sửa schema vật lý.
8. Sau khi phục hồi: khởi động một instance, chờ migration kết thúc, probe `/api/ready`, rồi mới mở writes/traffic. Xác nhận lại bằng SQL và lưu evidence.

## 7. Xử lý sự cố thường gặp

| Triệu chứng | Kiểm tra trước | Hành động an toàn |
|---|---|---|
| `/api/health` không phản hồi | Process, port, log startup | Kiểm tra lỗi cấu hình/JDK/Maven; không restart liên tục nếu đang migrate. |
| Health 200 nhưng ready 503 | SQL availability, DNS/port, TLS, credentials, pool logs | Giữ writes đóng; khôi phục SQL connectivity rồi đợi readiness xanh. Health không chứng minh SQL đang khỏe. |
| Backend dừng trước khi mở port | `ANYEN_DB_*`, cặp migration credentials, Flyway history và log | Dừng rollout, kiểm tra schema/history; không xóa migration history. |
| API 503 `DATABASE_UNAVAILABLE` | SQL health, timeout, pool saturation, `/api/ready` | Bảo toàn correlation ID, giảm/đóng writes khi cần; không đổi qua memory fallback để che lỗi dữ liệu. |
| API 409 nghiệp vụ | Body/status hiện tại, phiên bản hóa đơn/voucher | Tải lại dữ liệu và kiểm tra trạng thái trước khi retry; tránh gửi lại mutation mù. |
| SQL integration bị skipped | `ANYEN_DB_URL`, `ANYEN_DB_USER`, `ANYEN_DB_PASSWORD` và log runner | Coi là chưa kiểm chứng SQL; chỉ chạy trên database test cô lập, không dùng production. |
| Import bị lỗi | Báo cáo dry-run, SQL error, target counts và file backup | Không chạy commit lặp lại cho đến khi xác định nguyên nhân; test lại trên DB riêng và so sánh counts. |

## 8. Bàn giao incident

Lưu thời điểm bắt đầu/kết thúc, môi trường, commit/build, database/catalog, migration version, backup đã chọn, kết quả `VERIFYONLY`/restore test, health/readiness status, correlation IDs và hành động đã được phê duyệt. Làm sạch secrets khỏi log/ticket; không đính kèm tệp backup hoặc dữ liệu cá nhân nếu chưa qua kênh lưu trữ bảo mật.
