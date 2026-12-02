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
    private final ReservationService service;
    private final byte[] key;
    public ReservationController(ReservationService service, String staffKey) {
        this.service = service;
        key = staffKey.getBytes(StandardCharsets.UTF_8);
    }

    private static Map<String,String> fields(String data) {
        var values = new HashMap<String,String>();
        if (data == null || data.isEmpty()) return values;
        for (String part : data.split("&")) {
            String[] pair = part.split("=",2);
            if (pair.length == 2) values.put(URLDecoder.decode(pair[0],StandardCharsets.UTF_8),
                URLDecoder.decode(pair[1],StandardCharsets.UTF_8));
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
                byte[] body=x.getRequestBody().readNBytes(4097);
                if(body.length>4096){send(x,413,Map.of("error","Phiếu quá dài."));return;}
                send(x,201,view(service.reserve(fields(new String(body,StandardCharsets.UTF_8)))));
            } else if (path.equals("/api/staff/reservations") && method.equals("GET")) {
                send(x,200,service.list().stream().map(ReservationController::view).toList());
            } else if ((path.matches("/api/receipts/[0-9a-f-]{36}") && method.equals("GET")) ||
                       (path.matches("/api/staff/confirm/[0-9a-f-]{36}") && method.equals("POST"))) {
                UUID id=UUID.fromString(path.substring(path.lastIndexOf('/')+1));
                Reservation row=method.equals("GET") ? service.receipt(id) : service.confirm(id);
                if(row==null) send(x,404,Map.of("error","Phiếu không còn trong phiên máy chủ này."));
                else send(x,200,view(row));
            } else send(x,404,Map.of("error","Không tìm thấy API."));
        } catch (IllegalArgumentException e) { send(x,400,Map.of("error",e.getMessage())); }
          catch (IllegalStateException e) { send(x,409,Map.of("error",e.getMessage())); }
          finally { x.close(); }
    }
}

