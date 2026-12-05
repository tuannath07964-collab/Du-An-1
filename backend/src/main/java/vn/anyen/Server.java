package vn.anyen;

import com.sun.net.httpserver.HttpServer;
import vn.anyen.controller.ReservationController;
import vn.anyen.repository.PersistenceException;
import vn.anyen.repository.ReservationRepository;
import vn.anyen.repository.SqlServerReservationStore;
import vn.anyen.repository.SqlServerMemberRepository;
import vn.anyen.repository.SqlServerRestaurantRepository;
import vn.anyen.security.SqlServerStaffAuthStore;
import vn.anyen.service.MemberService;
import vn.anyen.service.ReservationService;
import vn.anyen.service.RestaurantAdminService;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class Server {
    public static void main(String[] args) throws Exception {
        int port;
        try { port = args.length == 0 ? 8081 : Integer.parseInt(args[0]); }
        catch (NumberFormatException e) { throw new IllegalArgumentException("Cổng phải là số nguyên từ 0 đến 65535."); }
        if (port < 0 || port > 65535) throw new IllegalArgumentException("Cổng ngoài phạm vi 0 đến 65535.");
        var server=HttpServer.create(new InetSocketAddress("127.0.0.1",port),0);
        String databaseUrl = System.getenv("ANYEN_DB_URL");
        boolean requireDatabase = Boolean.parseBoolean(System.getenv("ANYEN_REQUIRE_DATABASE"));
        SqlServerDatabase database = null;
        String key=System.getenv("ANYEN_STAFF_KEY");
        vn.anyen.repository.ReservationStore repository;
        SqlServerStaffAuthStore staffAuth=null;
        MemberService memberService=null;
        RestaurantAdminService restaurantAdminService=null;
        String databaseMode;
        if (databaseUrl != null && !databaseUrl.isBlank()) {
            database = SqlServerDatabase.connectFromEnvironment();
            repository = new SqlServerReservationStore(database.dataSource());
            staffAuth = new SqlServerStaffAuthStore(database.dataSource());
            memberService = new MemberService(new SqlServerMemberRepository(database.dataSource()));
            restaurantAdminService = new RestaurantAdminService(
                new SqlServerRestaurantRepository(database.dataSource()));
            databaseMode = "sqlserver";
        } else if (requireDatabase) {
            throw new IllegalStateException("ANYEN_DB_URL, ANYEN_DB_USER and ANYEN_DB_PASSWORD are required.");
        } else {
            if(key==null || key.isBlank()) throw new IllegalStateException("Khởi động qua backend/run.ps1 để cấp mã nhân viên.");
            repository = new ReservationRepository();
            databaseMode = "memory-fallback";
            System.err.println("{\"level\":\"WARN\",\"event\":\"memory_repository_enabled\",\"message\":\"Set ANYEN_REQUIRE_DATABASE=true outside local demo mode.\"}");
        }
        SqlServerDatabase databaseForShutdown = database;
        java.util.function.BooleanSupplier ready = database == null ? () -> true : database::isHealthy;
        Set<String> allowedOrigins=allowedOrigins();
        server.createContext("/api/",new ReservationController(
            new ReservationService(repository),key,databaseMode,ready,staffAuth,memberService,
            restaurantAdminService,allowedOrigins));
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
        ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
        server.setExecutor(executor);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            server.stop(1);
            executor.shutdownNow();
            if(databaseForShutdown!=null) databaseForShutdown.close();
        }));
        server.start();
        System.out.println("An Yen HTTP 127.0.0.1:"+server.getAddress().getPort());
    }

    private static Set<String> allowedOrigins() {
        String configured=System.getenv("ANYEN_CORS_ORIGINS");
        if (configured==null || configured.isBlank())
            return Set.of("http://127.0.0.1:8080","http://localhost:8080");
        return java.util.Arrays.stream(configured.split(","))
            .map(String::trim).filter(origin -> !origin.isEmpty()).collect(java.util.stream.Collectors.toUnmodifiableSet());
    }
}

