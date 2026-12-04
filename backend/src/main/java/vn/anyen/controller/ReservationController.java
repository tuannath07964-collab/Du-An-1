package vn.anyen.controller;

import com.sun.net.httpserver.*;
import vn.anyen.model.Reservation;
import vn.anyen.service.ReservationService;
import vn.anyen.util.Json;
import java.io.*;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

public final class ReservationController implements HttpHandler {
    private static final String UUID_PATH = "(?i:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})";
    private final ReservationService service;
    private final byte[] key;
    // This prototype binds exclusively to loopback. Keep separate bounded budgets for reads and writes.
    private final RequestBudget creates = new RequestBudget("ANYEN_CREATE_LIMIT", 60);
    private final RequestBudget receipts = new RequestBudget("ANYEN_RECEIPT_LIMIT", 240);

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
    public ReservationController(ReservationService service, String staffKey) {
        this.service = service;
        key = staffKey.getBytes(StandardCharsets.UTF_8);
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
    public void handle(HttpExchange x) throws IOException {
        try {
            x.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            x.getResponseHeaders().set("X-Frame-Options", "DENY");
            String path=x.getRequestURI().getPath(), method=x.getRequestMethod();
            String staff=x.getRequestHeaders().getFirst("X-Staff-Key");
            if (path.startsWith("/api/staff/") && (staff==null || !MessageDigest.isEqual(key,staff.getBytes(StandardCharsets.UTF_8)))) {
                send(x,401,Map.of("error","Mã truy cập nhân viên chưa đúng.")); return;
            }
            if (method.equals("POST") && !"1".equals(x.getRequestHeaders().getFirst("X-AnYen-Request"))) {
                send(x,403,Map.of("error","Yêu cầu không hợp lệ.")); return;
            }
            if (path.equals("/api/tables") && method.equals("GET")) {
                send(x,200,service.availability(service.arrival(fields(x.getRequestURI().getRawQuery()))));
            } else if (path.equals("/api/reservations") && method.equals("POST")) {
                String type = x.getRequestHeaders().getFirst("Content-Type");
                if (type == null || !"application/x-www-form-urlencoded".equalsIgnoreCase(type.split(";", 2)[0].trim())) {
                    send(x, 415, Map.of("error", "Cần gửi biểu mẫu đặt bàn."));
                    return;
                }
                if (!allowed(x, creates)) return;
                byte[] body=x.getRequestBody().readNBytes(4097);
                if(body.length>4096){send(x,413,Map.of("error","Phiếu quá dài."));return;}
                send(x,201,view(service.reserve(fields(new String(body,StandardCharsets.UTF_8)))));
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
        } catch (IllegalArgumentException e) { send(x,400,Map.of("error",e.getMessage())); }
          catch (IllegalStateException e) { send(x,409,Map.of("error",e.getMessage())); }
          catch (RuntimeException e) { send(x,500,Map.of("error","Máy chủ chưa thể xử lý yêu cầu.")); }
          finally { x.close(); }
    }
}

