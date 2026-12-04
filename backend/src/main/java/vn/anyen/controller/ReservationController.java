package vn.anyen.controller;

import com.sun.net.httpserver.*;
import vn.anyen.model.Reservation;
import vn.anyen.repository.PersistenceException;
import vn.anyen.security.SqlServerStaffAuthStore;
import vn.anyen.service.ReservationService;
import vn.anyen.util.Json;
import java.io.*;
import java.net.URLDecoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.BooleanSupplier;

public final class ReservationController implements HttpHandler {
    private static final String UUID_PATH = "(?i:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})";
    private final ReservationService service;
    private final byte[] key;
    private final String databaseMode;
    private final BooleanSupplier readiness;
    private final SqlServerStaffAuthStore sqlStaffAuth;
    private final Set<String> staffSessions = ConcurrentHashMap.newKeySet();
    // This prototype binds exclusively to loopback. Keep separate bounded budgets for reads and writes.
    private final RequestBudget creates = new RequestBudget("ANYEN_CREATE_LIMIT", 60);
    private final RequestBudget receipts = new RequestBudget("ANYEN_RECEIPT_LIMIT", 240);
    private final RequestBudget staffLogins = new RequestBudget("ANYEN_STAFF_LOGIN_LIMIT", 10);

    private static final class RequestBudget {
        private final int limit;
        private long start = System.nanoTime();
        private int count;

        RequestBudget(String variable, int fallback) {
            String value = System.getenv(variable);
            limit = value == null ? fallback : Integer.parseInt(value);
            if (limit < 1) throw new IllegalArgumentException(variable + " must be positive");
        }

        synchronized boolean accept() {
            long now = System.nanoTime();
            if (now - start >= java.time.Duration.ofMinutes(1).toNanos()) {
                start = now;
                count = 0;
            }
            if (count >= limit) return false;
            count++;
            return true;
        }
    }

    private static boolean allowed(HttpExchange x, RequestBudget budget) throws IOException {
        if (budget.accept()) return true;
        x.getResponseHeaders().set("Retry-After", "60");
        send(x, 429, Map.of("error", "Vui lòng thử lại sau một phút."));
        return false;
    }
    public ReservationController(ReservationService service, String staffKey, String databaseMode,
                                 BooleanSupplier readiness, SqlServerStaffAuthStore sqlStaffAuth) {
        this.service = service;
        key = staffKey == null ? new byte[0] : staffKey.getBytes(StandardCharsets.UTF_8);
        this.databaseMode = databaseMode;
        this.readiness=readiness;
        this.sqlStaffAuth=sqlStaffAuth;
    }

    private static String decodeField(String encoded) {
        try {
            return URLDecoder.decode(encoded, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Mã hóa biểu mẫu không hợp lệ.", e);
        }
    }

    private static Map<String,String> fields(String data) {
        var values = new HashMap<String,String>();
        if (data == null || data.isEmpty()) return values;
        for (String part : data.split("&")) {
            String[] pair = part.split("=",2);
            if (pair.length != 2 || pair[0].isBlank()) throw new IllegalArgumentException("Trường biểu mẫu không hợp lệ.");
            String name = decodeField(pair[0]);
            if (values.putIfAbsent(name, decodeField(pair[1])) != null)
                throw new IllegalArgumentException("Trường biểu mẫu bị lặp.");
        }
        return values;
    }
    private static UUID idempotentReceipt(String key) {
        try {
            byte[] digest=MessageDigest.getInstance("SHA-256")
                .digest(("anyen-reservation:"+key).getBytes(StandardCharsets.UTF_8));
            digest[6]=(byte)((digest[6]&0x0f)|0x50);
            digest[8]=(byte)((digest[8]&0x3f)|0x80);
            ByteBuffer bytes=ByteBuffer.wrap(digest);
            return new UUID(bytes.getLong(),bytes.getLong());
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable.",e);
        }
    }
    private static Map<String,Object> view(Reservation row) {
        return Map.of("receipt",row.receipt().toString(),"name",row.name(),"phone",row.phone(),
            "table",row.table(),"arrival",row.arrival().toString(),"guests",row.guests(),
            "status",row.confirmed() ? "confirmed" : "pending");
    }
    private static void send(HttpExchange x,int status,Object data) throws IOException {
        byte[] bytes = Json.encode(data).getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type","application/json; charset=utf-8");
        x.getResponseHeaders().set("Cache-Control","no-store");
        x.sendResponseHeaders(status,bytes.length);
        x.getResponseBody().write(bytes);
    }
    private static void logFailure(String event, String correlationId, Throwable error) {
        System.err.println(Json.encode(Map.of("level","ERROR","event",event,
            "correlationId",correlationId==null?"unknown":correlationId,
            "errorType",error.getClass().getSimpleName(),
            "message",error.getMessage()==null?"unknown":error.getMessage())));
    }
    private boolean staffAuthorized(HttpExchange x) {
        String authorization = x.getRequestHeaders().getFirst("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) return false;
        String token=authorization.substring("Bearer ".length()).trim();
        return sqlStaffAuth==null ? staffSessions.contains(token) : sqlStaffAuth.isAuthorized(token);
    }
    public void handle(HttpExchange x) throws IOException {
        String correlationId=null;
        try {
            x.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            x.getResponseHeaders().set("X-Frame-Options", "DENY");
            String path=x.getRequestURI().getPath(), method=x.getRequestMethod();
            correlationId=x.getRequestHeaders().getFirst("X-Correlation-ID");
            if(correlationId==null || correlationId.isBlank()) correlationId=UUID.randomUUID().toString();
            x.getResponseHeaders().set("X-Correlation-ID",correlationId);
            if (method.equals("POST") && !"1".equals(x.getRequestHeaders().getFirst("X-AnYen-Request"))) {
                send(x,403,Map.of("error","Yêu cầu không hợp lệ.")); return;
            }
            if (path.equals("/api/health") && method.equals("GET")) {
                send(x,200,Map.of("status","ok","service","anyen-reservation","database",databaseMode));
            } else if (path.equals("/api/ready") && method.equals("GET")) {
                boolean ready=readiness.getAsBoolean();
                send(x,ready?200:503,Map.of("status",ready?"ready":"not-ready","database",databaseMode));
            } else if (path.equals("/api/tables") && method.equals("GET")) {
                send(x,200,service.availability(service.arrival(fields(x.getRequestURI().getRawQuery()))));
            } else if (path.equals("/api/staff/login") && method.equals("POST")) {
                if (!allowed(x, staffLogins)) return;
                String type = x.getRequestHeaders().getFirst("Content-Type");
                if (type == null || !"application/x-www-form-urlencoded".equalsIgnoreCase(type.split(";",2)[0].trim())) {
                    send(x,415,Map.of("error","Cần gửi biểu mẫu đăng nhập nhân viên.")); return;
                }
                byte[] body=x.getRequestBody().readNBytes(4097);
                if(body.length>4096){send(x,413,Map.of("error","Phiếu quá dài."));return;}
                Map<String,String> credentials=fields(new String(body,StandardCharsets.UTF_8));
                String token;
                if(sqlStaffAuth!=null){
                    char[] password=credentials.getOrDefault("password","").toCharArray();
                    try {
                        token=sqlStaffAuth.login(credentials.getOrDefault("email",""),password,
                            x.getRemoteAddress().getAddress().getHostAddress(),
                            x.getRequestHeaders().getFirst("User-Agent"));
                    } finally {
                        Arrays.fill(password,'\0');
                    }
                    if(token==null){send(x,401,Map.of("error","Email hoặc mật khẩu không đúng."));return;}
                } else {
                    String supplied=credentials.getOrDefault("key","");
                    if(!MessageDigest.isEqual(key,supplied.getBytes(StandardCharsets.UTF_8))){
                        send(x,401,Map.of("error","Mã truy cập nhân viên chưa đúng.")); return;
                    }
                    token=UUID.randomUUID().toString();
                    staffSessions.add(token);
                }
                send(x,200,Map.of("token",token));
            } else if (path.equals("/api/staff/logout") && method.equals("POST")) {
                String authorization=x.getRequestHeaders().getFirst("Authorization");
                if(authorization!=null && authorization.startsWith("Bearer ")){
                    String token=authorization.substring("Bearer ".length()).trim();
                    if(sqlStaffAuth==null) staffSessions.remove(token);
                    else sqlStaffAuth.logout(token);
                }
                send(x,200,Map.of("ok",true));
            } else if (path.startsWith("/api/staff/") && !staffAuthorized(x)) {
                send(x,401,Map.of("error","Phiên nhân viên chưa đăng nhập hoặc đã hết hạn."));
            } else if (path.equals("/api/reservations") && method.equals("POST")) {
                String type = x.getRequestHeaders().getFirst("Content-Type");
                if (type == null || !"application/x-www-form-urlencoded".equalsIgnoreCase(type.split(";", 2)[0].trim())) {
                    send(x, 415, Map.of("error", "Cần gửi biểu mẫu đặt bàn."));
                    return;
                }
                if (!allowed(x, creates)) return;
                byte[] body=x.getRequestBody().readNBytes(4097);
                if(body.length>4096){send(x,413,Map.of("error","Phiếu quá dài."));return;}
                String keyHeader=x.getRequestHeaders().getFirst("Idempotency-Key");
                UUID receipt=UUID.randomUUID();
                if(keyHeader!=null){
                    String normalized=keyHeader.trim();
                    if(!normalized.matches("[A-Za-z0-9._:-]{16,128}")){
                        send(x,400,Map.of("error","Idempotency-Key phải dài từ 16 đến 128 ký tự hợp lệ."));return;
                    }
                    receipt=idempotentReceipt(normalized);
                }
                send(x,201,view(service.reserve(fields(new String(body,StandardCharsets.UTF_8)),receipt)));
            } else if (path.equals("/api/staff/reservations") && method.equals("GET")) {
                send(x,200,service.list().stream().map(ReservationController::view).toList());
            } else if ((path.matches("/api/receipts/" + UUID_PATH) && method.equals("GET")) ||
                       (path.matches("/api/staff/confirm/" + UUID_PATH) && method.equals("POST"))) {
                if (method.equals("GET") && !allowed(x, receipts)) return;
                UUID id=UUID.fromString(path.substring(path.lastIndexOf('/')+1));
                Reservation row=method.equals("GET") ? service.receipt(id) : service.confirm(id);
                if(row==null) send(x,404,Map.of("error","Phiếu không còn trong phiên máy chủ này."));
                else send(x,200,view(row));
            } else send(x,404,Map.of("error","Không tìm thấy API."));
        } catch (PersistenceException e) {
            Throwable cause=e.getCause();
            String state=cause instanceof java.sql.SQLException sqlError ? sqlError.getSQLState() : "unknown";
            logFailure("persistence_failure",correlationId,cause);
            System.err.println(Json.encode(Map.of("level","ERROR","event","persistence_failure_detail",
                "correlationId",correlationId==null?"unknown":correlationId,"sqlState",state)));
            send(x,503,Map.of("error","Cơ sở dữ liệu tạm thời không thể xử lý yêu cầu."));
        } catch (IOException e) {
            logFailure("http_io_failure",correlationId,e);
            throw e;
        } catch (IllegalArgumentException e) { send(x,400,Map.of("error",e.getMessage())); }
          catch (IllegalStateException e) { send(x,409,Map.of("error",e.getMessage())); }
          catch (RuntimeException e) {
              logFailure("request_failure",correlationId,e);
              send(x,500,Map.of("error","Máy chủ chưa thể xử lý yêu cầu."));
          }
          finally { x.close(); }
    }
}

