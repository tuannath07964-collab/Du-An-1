package vn.anyen;

import com.sun.net.httpserver.HttpServer;
import vn.anyen.controller.ReservationController;
import vn.anyen.repository.ReservationRepository;
import vn.anyen.service.ReservationService;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.concurrent.Executors;

public final class Server {
    public static void main(String[] args) throws Exception {
        int port;
        try { port = args.length == 0 ? 8081 : Integer.parseInt(args[0]); }
        catch (NumberFormatException e) { throw new IllegalArgumentException("Cổng phải là số nguyên từ 0 đến 65535."); }
        if (port < 0 || port > 65535) throw new IllegalArgumentException("Cổng ngoài phạm vi 0 đến 65535.");
        String key=System.getenv("ANYEN_STAFF_KEY");
        if(key==null || key.isBlank()) throw new IllegalStateException("Khởi động qua backend/run.ps1 để cấp mã nhân viên.");
        var server=HttpServer.create(new InetSocketAddress("127.0.0.1",port),0);
        server.createContext("/api/",new ReservationController(new ReservationService(new ReservationRepository()),key));
        var pages=Map.of("/","booking.html","/dat-ban.html","booking.html","/admin.html","staff.html",
            "/app.js","app.js","/style.css","style.css","/staff.js","staff.js","/booking.js","booking.js");
        var resources = new java.util.HashMap<String,byte[]>();
        for (var file : pages.values()) {
            if (resources.containsKey(file)) continue;
            try (var input = Server.class.getResourceAsStream("/web/" + file)) {
                if (input != null) resources.put(file, input.readAllBytes());
            }
        }
        server.createContext("/",x->{
            try {
                String file=pages.get(x.getRequestURI().getPath());
                boolean head = x.getRequestMethod().equals("HEAD");
                x.getResponseHeaders().set("X-Content-Type-Options","nosniff");
                x.getResponseHeaders().set("X-Frame-Options","DENY");
                if(file==null || !(head || x.getRequestMethod().equals("GET"))) {x.sendResponseHeaders(404,-1);return;}
                byte[] bytes = resources.get(file);
                if (bytes == null) { x.sendResponseHeaders(404,-1); return; }
                x.getResponseHeaders().set("Content-Security-Policy", "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
                String type=file.endsWith("js")?"text/javascript":file.endsWith("css")?"text/css":"text/html";
                x.getResponseHeaders().set("Content-Type",type+"; charset=utf-8");
                x.getResponseHeaders().set("Cache-Control","no-store");
                x.getResponseHeaders().set("Referrer-Policy","no-referrer");
                if (head) {
                    x.getResponseHeaders().set("Content-Length", Integer.toString(bytes.length));
                    x.sendResponseHeaders(200,-1);
                    return;
                }
                x.sendResponseHeaders(200,bytes.length);
                x.getResponseBody().write(bytes);
            } finally { x.close(); }
        });
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        Runtime.getRuntime().addShutdownHook(new Thread(() -> server.stop(1)));
        server.start();
        System.out.println("An Yen HTTP 127.0.0.1:"+server.getAddress().getPort());
    }
}

