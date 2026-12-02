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
        int port=args.length==0 ? 8081 : Integer.parseInt(args[0]);
        String key=System.getenv("ANYEN_STAFF_KEY");
        if(key==null || key.isBlank()) throw new IllegalStateException("Khởi động qua backend/run.ps1 để cấp mã nhân viên.");
        var server=HttpServer.create(new InetSocketAddress("127.0.0.1",port),0);
        server.createContext("/api/",new ReservationController(new ReservationService(new ReservationRepository()),key));
        var pages=Map.of("/","booking.html","/dat-ban.html","booking.html","/admin.html","staff.html",
            "/app.js","app.js","/style.css","style.css","/staff.js","staff.js","/booking.js","booking.js");
        server.createContext("/",x->{
            try {
                String file=pages.get(x.getRequestURI().getPath());
                if(file==null || !x.getRequestMethod().equals("GET")) {x.sendResponseHeaders(404,-1);return;}
                try(var in=Server.class.getResourceAsStream("/web/"+file)){
                    byte[] bytes=in.readAllBytes();
                    String type=file.endsWith("js")?"text/javascript":file.endsWith("css")?"text/css":"text/html";
                    x.getResponseHeaders().set("Content-Type",type+"; charset=utf-8");
                    x.getResponseHeaders().set("Cache-Control","no-store");
                    x.getResponseHeaders().set("Referrer-Policy","no-referrer");
                    x.sendResponseHeaders(200,bytes.length);
                    x.getResponseBody().write(bytes);
                }
            } finally { x.close(); }
        });
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
        System.out.println("An Yen HTTP 127.0.0.1:"+server.getAddress().getPort());
    }
}

