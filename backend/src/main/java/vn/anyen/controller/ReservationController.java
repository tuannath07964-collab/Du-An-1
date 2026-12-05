package vn.anyen.controller;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.*;
import vn.anyen.model.MemberProfile;
import vn.anyen.model.Reservation;
import vn.anyen.model.StaffProfile;
import vn.anyen.model.TodayBoard;
import vn.anyen.repository.DuplicateMemberEmailException;
import vn.anyen.repository.PersistenceException;
import vn.anyen.security.SqlServerStaffAuthStore;
import vn.anyen.service.MemberService;
import vn.anyen.service.ReservationService;
import vn.anyen.service.RestaurantAdminService;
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
    private static final ObjectMapper JSON = new ObjectMapper()
        .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION);
    private final ReservationService service;
    private final byte[] key;
    private final String databaseMode;
    private final BooleanSupplier readiness;
    private final SqlServerStaffAuthStore sqlStaffAuth;
    private final MemberService memberService;
    private final RestaurantAdminService restaurantAdminService;
    private final Set<String> allowedOrigins;
    private final Set<String> staffSessions = ConcurrentHashMap.newKeySet();
    // This prototype binds exclusively to loopback. Keep separate bounded budgets for reads and writes.
    private final RequestBudget creates = new RequestBudget("ANYEN_CREATE_LIMIT", 60);
    private final RequestBudget tableQueries = new RequestBudget("ANYEN_TABLES_LIMIT", 120);
    private final RequestBudget memberAuth = new RequestBudget("ANYEN_MEMBER_AUTH_LIMIT", 20);
    private final RequestBudget staffLogins = new RequestBudget("ANYEN_STAFF_LOGIN_LIMIT", 10);
    private final RequestBudget bookingLookups = new RequestBudget("ANYEN_LOOKUP_LIMIT", 20);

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

    private static boolean allowed(HttpExchange x, RequestBudget budget,String correlationId) throws IOException {
        if (budget.accept()) return true;
        x.getResponseHeaders().set("Retry-After", "60");
        sendError(x,429,"RATE_LIMITED","Vui lòng thử lại sau một phút.",correlationId);
        return false;
    }
    public ReservationController(ReservationService service, String staffKey, String databaseMode,
                                 BooleanSupplier readiness, SqlServerStaffAuthStore sqlStaffAuth,
                                 MemberService memberService, RestaurantAdminService restaurantAdminService,
                                 Set<String> allowedOrigins) {
        this.service = service;
        key = staffKey == null ? new byte[0] : staffKey.getBytes(StandardCharsets.UTF_8);
        this.databaseMode = databaseMode;
        this.readiness=readiness;
        this.sqlStaffAuth=sqlStaffAuth;
        this.memberService=memberService;
        this.restaurantAdminService=restaurantAdminService;
        this.allowedOrigins=Set.copyOf(allowedOrigins);
    }

    private static final class HttpProblem extends RuntimeException {
        private final int status;
        private final String code;
        HttpProblem(int status,String code,String message) {
            super(message);
            this.status=status;
            this.code=code;
        }
    }

    private static Map<String,String> jsonFields(byte[] body) {
        try {
            Map<String,Object> values=JSON.readValue(body,new TypeReference<>() {});
            if (values==null) throw new HttpProblem(400,"VALIDATION_ERROR","Body JSON phải là một object.");
            Map<String,String> result=new HashMap<>();
            for (var entry:values.entrySet()) {
                Object value=entry.getValue();
                if (!(value instanceof String || value instanceof Number || value instanceof Boolean)) {
                    throw new HttpProblem(400,"VALIDATION_ERROR","Giá trị trường JSON không hợp lệ.");
                }
                result.put(entry.getKey(),String.valueOf(value));
            }
            return result;
        } catch (com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new HttpProblem(400,"VALIDATION_ERROR","JSON không hợp lệ.");
        } catch (IOException error) {
            throw new HttpProblem(400,"VALIDATION_ERROR","JSON không hợp lệ.");
        }
    }

    private static Map<String,String> readFields(HttpExchange x) throws IOException {
        String type=x.getRequestHeaders().getFirst("Content-Type");
        if (type==null) throw new HttpProblem(415,"UNSUPPORTED_MEDIA_TYPE","Cần gửi JSON UTF-8.");
        String mediaType=type.split(";",2)[0].trim();
        if (!mediaType.equalsIgnoreCase("application/json")) {
            throw new HttpProblem(415,"UNSUPPORTED_MEDIA_TYPE","Cần gửi JSON UTF-8.");
        }
        byte[] body=x.getRequestBody().readNBytes(4097);
        if (body.length>4096) throw new HttpProblem(413,"REQUEST_TOO_LARGE","Yêu cầu vượt quá giới hạn kích thước.");
        return jsonFields(body);
    }

    private static void allowFields(Map<String,String> fields,String... allowed) {
        Set<String> accepted=Set.of(allowed);
        if (!accepted.containsAll(fields.keySet()))
            throw new HttpProblem(400,"VALIDATION_ERROR","Yêu cầu chứa trường không được hỗ trợ.");
    }

    private void cors(HttpExchange x) {
        String origin=x.getRequestHeaders().getFirst("Origin");
        if (origin!=null && allowedOrigins.contains(origin)) {
            x.getResponseHeaders().set("Access-Control-Allow-Origin",origin);
            x.getResponseHeaders().set("Vary","Origin");
            x.getResponseHeaders().set("Access-Control-Allow-Methods","GET, POST, OPTIONS");
            x.getResponseHeaders().set("Access-Control-Allow-Headers",
                "Content-Type, X-AnYen-Request, Idempotency-Key, X-Correlation-ID, Authorization");
            x.getResponseHeaders().set("Access-Control-Max-Age","600");
        }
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
        var result=new LinkedHashMap<String,Object>();
        result.put("receipt",row.receipt().toString());
        result.put("name",row.name());
        result.put("phone",Objects.toString(row.phone(),""));
        result.put("table",row.table());
        result.put("arrival",row.arrival().toString());
        result.put("guests",row.guests());
        result.put("status",row.cancelled() ? "cancelled" : row.confirmed() ? "confirmed" : "pending");
        return result;
    }
    private static Map<String,Object> publicView(Reservation row,boolean includeName) {
        var result=new LinkedHashMap<String,Object>();
        result.put("receipt",row.receipt().toString());
        if (includeName) result.put("name",row.name());
        result.put("table",row.table());
        result.put("arrival",row.arrival().toString());
        result.put("guests",row.guests());
        result.put("status",row.cancelled() ? "cancelled" : row.confirmed() ? "confirmed" : "pending");
        return result;
    }
    private static Map<String,Object> memberView(MemberProfile member) {
        var result=new LinkedHashMap<String,Object>();
        result.put("id",member.id());
        result.put("name",member.name());
        result.put("email",member.email());
        result.put("points",member.points());
        result.put("vouchers",member.vouchers().stream().map(voucher -> Map.of(
            "code",voucher.code(),
            "description",Objects.toString(voucher.description(),""),
            "type",voucher.type(),
            "value",voucher.value(),
            "minimumOrder",voucher.minimumOrder(),
            "pointsCost",voucher.pointsCost(),
            "used",voucher.used(),
            "active",voucher.active(),
            "available",voucher.available(),
            "receivedAt",voucher.receivedAt().toString())).toList());
        return result;
    }
    private static Map<String,Object> todayBoardView(TodayBoard board) {
        var result=new LinkedHashMap<String,Object>();
        result.put("date",board.date().toString());
        result.put("summary",Map.of(
            "reservations",board.reservations(),
            "pending",board.pending(),
            "busy",board.busy(),
            "guests",board.guests()));
        result.put("tables",board.tables().stream().map(table -> Map.of(
            "code",table.code(),
            "zone",table.zone(),
            "capacity",table.capacity(),
            "status",table.status(),
            "reservations",table.reservations(),
            "guests",table.guests())).toList());
        return result;
    }
    private void requireMemberService() {
        if (memberService==null)
            throw new HttpProblem(503,"DATABASE_UNAVAILABLE","Tài khoản hội viên cần kết nối SQL Server.");
    }
    private static String bearerToken(HttpExchange x) {
        String authorization=x.getRequestHeaders().getFirst("Authorization");
        if (authorization==null || !authorization.startsWith("Bearer ")) return null;
        return authorization.substring("Bearer ".length()).trim();
    }
    private static void sendError(HttpExchange x,int status,String code,String message,String correlationId)
        throws IOException {
        var body=new LinkedHashMap<String,Object>();
        body.put("error",message);
        body.put("code",code);
        body.put("correlationId",correlationId);
        send(x,status,body);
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

    private static Map<String,Object> staffView(StaffProfile staff) {
        var result=new LinkedHashMap<String,Object>();
        result.put("accountId",staff.accountId());
        result.put("employeeId",staff.employeeId());
        result.put("email",staff.email());
        result.put("name",staff.name());
        result.put("role",staff.role());
        result.put("jobTitle",staff.jobTitle());
        result.put("phone",staff.phone());
        result.put("active",staff.active());
        return result;
    }

    private StaffProfile currentStaff(HttpExchange x,String correlationId) throws IOException {
        String token=bearerToken(x);
        StaffProfile staff=sqlStaffAuth==null ? null : sqlStaffAuth.current(token);
        if (staff==null) {
            sendError(x,401,"UNAUTHORIZED","Phiên nhân viên chưa đăng nhập hoặc đã hết hạn.",correlationId);
            return null;
        }
        return staff;
    }

    private void requireRestaurantAdminService() {
        if (restaurantAdminService==null)
            throw new HttpProblem(503,"DATABASE_UNAVAILABLE","Nghiệp vụ quầy cần kết nối SQL Server.");
    }

    private static long pathId(String path,String prefix) {
        String suffix=path.substring(prefix.length());
        String value=suffix.split("/",2)[0];
        return parsePositiveLong(value);
    }

    private static long parsePositiveLong(String value) {
        try {
            long id=Long.parseLong(value);
            if (id<1) throw new NumberFormatException();
            return id;
        } catch (NumberFormatException error) {
            throw new HttpProblem(400,"VALIDATION_ERROR","Mã bản ghi không hợp lệ.");
        }
    }

    private static int parsePositiveInt(String value) {
        long id=parsePositiveLong(value);
        if (id>Integer.MAX_VALUE)
            throw new HttpProblem(400,"VALIDATION_ERROR","Mã bản ghi không hợp lệ.");
        return (int)id;
    }

    private static int integerField(Map<String,String> fields,String name) {
        return parsePositiveInt(fields.getOrDefault(name,""));
    }

    public void handle(HttpExchange x) throws IOException {
        String correlationId=null;
        String path="";
        try {
            cors(x);
            x.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            x.getResponseHeaders().set("X-Frame-Options", "DENY");
            path=x.getRequestURI().getPath();
            String method=x.getRequestMethod();
            correlationId=x.getRequestHeaders().getFirst("X-Correlation-ID");
            if(correlationId==null || correlationId.isBlank()) correlationId=UUID.randomUUID().toString();
            x.getResponseHeaders().set("X-Correlation-ID",correlationId);
            if (method.equals("OPTIONS")) {
                String origin=x.getRequestHeaders().getFirst("Origin");
                if (origin==null || !allowedOrigins.contains(origin)) {
                    sendError(x,403,"INVALID_ORIGIN","Nguồn truy cập không được phép.",correlationId);
                } else {
                    x.sendResponseHeaders(204,-1);
                }
                return;
            }
            if (method.equals("POST") && !"1".equals(x.getRequestHeaders().getFirst("X-AnYen-Request"))) {
                sendError(x,403,"INVALID_REQUEST","Yêu cầu không hợp lệ.",correlationId); return;
            }
            if (path.equals("/api/health") && method.equals("GET")) {
                send(x,200,Map.of("status","ok","service","anyen-reservation","database",databaseMode));
            } else if (path.equals("/api/ready") && method.equals("GET")) {
                boolean ready=readiness.getAsBoolean();
                send(x,ready?200:503,Map.of("status",ready?"ready":"not-ready","database",databaseMode));
            } else if (path.equals("/api/tables/today") && method.equals("GET")) {
                if (!allowed(x,tableQueries,correlationId)) return;
                send(x,200,todayBoardView(service.todayBoard(java.time.LocalDate.now(ReservationService.ZONE))));
            } else if (path.equals("/api/members/register") && method.equals("POST")) {
                requireMemberService();
                if (!allowed(x,memberAuth,correlationId)) return;
                Map<String,String> fields=readFields(x);
                allowFields(fields,"name","phone","email","password");
                char[] password=fields.getOrDefault("password","").toCharArray();
                MemberService.AuthenticatedMember authenticated;
                try {
                    authenticated=memberService.register(fields.get("name"),fields.get("phone"),
                        fields.get("email"),password,x.getRemoteAddress().getAddress().getHostAddress(),
                        x.getRequestHeaders().getFirst("User-Agent"));
                } finally {
                    Arrays.fill(password,'\0');
                }
                send(x,201,Map.of("token",authenticated.token(),"member",memberView(authenticated.member())));
            } else if (path.equals("/api/members/login") && method.equals("POST")) {
                requireMemberService();
                if (!allowed(x,memberAuth,correlationId)) return;
                Map<String,String> fields=readFields(x);
                allowFields(fields,"email","password");
                char[] password=fields.getOrDefault("password","").toCharArray();
                MemberService.AuthenticatedMember authenticated=memberService.login(
                    fields.getOrDefault("email",""),password,x.getRemoteAddress().getAddress().getHostAddress(),
                    x.getRequestHeaders().getFirst("User-Agent"));
                if (authenticated==null) sendError(x,401,"INVALID_CREDENTIALS",
                    "Email hoặc mật khẩu không đúng.",correlationId);
                else send(x,200,Map.of("token",authenticated.token(),"member",memberView(authenticated.member())));
            } else if (path.equals("/api/members/me") && method.equals("GET")) {
                requireMemberService();
                MemberProfile member=memberService.current(bearerToken(x));
                if (member==null) sendError(x,401,"UNAUTHORIZED","Phiên hội viên đã hết hạn hoặc không hợp lệ.",correlationId);
                else send(x,200,memberView(member));
            } else if (path.equals("/api/members/logout") && method.equals("POST")) {
                requireMemberService();
                String token=bearerToken(x);
                if (token==null || memberService.current(token)==null)
                    sendError(x,401,"UNAUTHORIZED","Phiên hội viên đã hết hạn hoặc không hợp lệ.",correlationId);
                else {
                    memberService.logout(token);
                    send(x,200,Map.of("ok",true));
                }
            } else if (path.equals("/api/tables") && method.equals("GET")) {
                if (!allowed(x,tableQueries,correlationId)) return;
                Map<String,String> query=fields(x.getRequestURI().getRawQuery());
                allowFields(query,"date","time","guests");
                Integer guests=null;
                if (query.containsKey("guests")) {
                    try { guests=Integer.valueOf(query.get("guests")); }
                    catch (NumberFormatException error) { throw new HttpProblem(400,"INVALID_QUERY","Số khách không hợp lệ."); }
                    if (guests<1 || guests>50) throw new HttpProblem(400,"INVALID_QUERY","Số khách phải từ 1 đến 50.");
                }
                send(x,200,service.availability(service.arrival(query),guests));
            } else if (path.equals("/api/staff/login") && method.equals("POST")) {
                if (!allowed(x, staffLogins,correlationId)) return;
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
            } else if (path.equals("/api/staff/me") && method.equals("GET")) {
                StaffProfile staff=currentStaff(x,correlationId);
                if (staff!=null) send(x,200,staffView(staff));
            } else if (path.equals("/api/staff/menu") && method.equals("GET")) {
                requireRestaurantAdminService();
                send(x,200,restaurantAdminService.menu());
            } else if (path.equals("/api/staff/tables") && method.equals("GET")) {
                requireRestaurantAdminService();
                send(x,200,restaurantAdminService.tables());
            } else if (path.equals("/api/staff/orders") && method.equals("GET")) {
                requireRestaurantAdminService();
                send(x,200,restaurantAdminService.orders());
            } else if (path.matches("/api/staff/orders/[0-9]+") && method.equals("GET")) {
                requireRestaurantAdminService();
                long id=pathId(path,"/api/staff/orders/");
                send(x,200,restaurantAdminService.order(id));
            } else if (path.matches("/api/staff/orders/[0-9]+/items") && method.equals("POST")) {
                requireRestaurantAdminService();
                long id=pathId(path,"/api/staff/orders/");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"dishId","quantity");
                send(x,200,restaurantAdminService.addOrderItem(id,
                    integerField(fields,"dishId"),integerField(fields,"quantity")));
            } else if (path.matches("/api/staff/orders/[0-9]+/items/[0-9]+/quantity") && method.equals("POST")) {
                requireRestaurantAdminService();
                String[] parts=path.substring("/api/staff/orders/".length()).split("/");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"quantity");
                send(x,200,restaurantAdminService.setOrderItemQuantity(
                    parsePositiveLong(parts[0]),parsePositiveInt(parts[2]),integerField(fields,"quantity")));
            } else if (path.matches("/api/staff/orders/[0-9]+/items/[0-9]+/remove") && method.equals("POST")) {
                requireRestaurantAdminService();
                String[] parts=path.substring("/api/staff/orders/".length()).split("/");
                Map<String,String> fields=readFields(x);
                allowFields(fields);
                send(x,200,restaurantAdminService.removeOrderItem(
                    parsePositiveLong(parts[0]),parsePositiveInt(parts[2])));
            } else if (path.matches("/api/staff/orders/[0-9]+/status") && method.equals("POST")) {
                requireRestaurantAdminService();
                StaffProfile staff=currentStaff(x,correlationId);
                if (staff==null) return;
                long id=pathId(path,"/api/staff/orders/");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"status");
                send(x,200,restaurantAdminService.transitionOrder(id,fields.get("status"),staff.accountId()));
            } else if (path.matches("/api/staff/orders/[0-9]+/voucher") && method.equals("POST")) {
                requireRestaurantAdminService();
                long id=pathId(path,"/api/staff/orders/");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"walletVoucherId");
                send(x,200,restaurantAdminService.applyVoucher(id,fields.get("walletVoucherId")));
            } else if (path.matches("/api/staff/orders/[0-9]+/pay") && method.equals("POST")) {
                requireRestaurantAdminService();
                StaffProfile staff=currentStaff(x,correlationId);
                if (staff==null) return;
                long id=pathId(path,"/api/staff/orders/");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"paymentMethod");
                send(x,200,restaurantAdminService.payOrder(id,fields.get("paymentMethod"),staff.accountId()));
            } else if (path.equals("/api/staff/dashboard") && method.equals("GET")) {
                requireRestaurantAdminService();
                send(x,200,restaurantAdminService.dashboard());
            } else if (path.equals("/api/staff/customers") && method.equals("GET")) {
                requireRestaurantAdminService();
                send(x,200,restaurantAdminService.customers());
            } else if (path.equals("/api/staff/vouchers") && method.equals("GET")) {
                requireRestaurantAdminService();
                send(x,200,restaurantAdminService.vouchers());
            } else if (path.matches("/api/staff/customers/[0-9]+/exchange") && method.equals("POST")) {
                requireRestaurantAdminService();
                long id=pathId(path,"/api/staff/customers/");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"voucherCode");
                send(x,201,restaurantAdminService.exchangeVoucher(Math.toIntExact(id),fields.get("voucherCode")));
            } else if (path.equals("/api/staff/employees") && method.equals("GET")) {
                requireRestaurantAdminService();
                StaffProfile staff=currentStaff(x,correlationId);
                if (staff==null) return;
                if (!staff.role().equals("Quản lý"))
                    throw new HttpProblem(403,"FORBIDDEN","Chỉ Quản lý được xem danh sách nhân viên.");
                send(x,200,restaurantAdminService.employees());
            } else if (path.equals("/api/staff/employees") && method.equals("POST")) {
                requireRestaurantAdminService();
                StaffProfile staff=currentStaff(x,correlationId);
                if (staff==null) return;
                if (!staff.role().equals("Quản lý"))
                    throw new HttpProblem(403,"FORBIDDEN","Chỉ Quản lý được quản lý nhân viên.");
                Map<String,String> fields=readFields(x);
                allowFields(fields,"name","phone","jobTitle","role","email","password");
                send(x,201,restaurantAdminService.createEmployee(fields));
            } else if (path.matches("/api/staff/employees/[0-9]+") && method.equals("POST")) {
                requireRestaurantAdminService();
                StaffProfile staff=currentStaff(x,correlationId);
                if (staff==null) return;
                if (!staff.role().equals("Quản lý"))
                    throw new HttpProblem(403,"FORBIDDEN","Chỉ Quản lý được quản lý nhân viên.");
                int id=Math.toIntExact(pathId(path,"/api/staff/employees/"));
                Map<String,String> fields=readFields(x);
                allowFields(fields,"name","phone","jobTitle","role","password","active");
                if (id==staff.employeeId() &&
                    (!Boolean.parseBoolean(fields.get("active")) || !"Quản lý".equals(fields.get("role"))))
                    throw new HttpProblem(409,"SELF_LOCKOUT","Không thể tự khóa hoặc hạ quyền tài khoản đang sử dụng.");
                send(x,200,restaurantAdminService.updateEmployee(id,fields));
            } else if (path.equals("/api/reservations/lookup") && method.equals("POST")) {
                if (!allowed(x,bookingLookups,correlationId)) return;
                Map<String,String> fields=readFields(x);
                allowFields(fields,"receipt","phone");
                UUID receipt=parseReceipt(fields.getOrDefault("receipt",""));
                Reservation row=service.lookup(receipt,fields.getOrDefault("phone",""));
                if (row==null) sendError(x,404,"BOOKING_NOT_FOUND","Không tìm thấy đặt bàn phù hợp.",correlationId);
                else send(x,200,publicView(row,true));
            } else if (path.startsWith("/api/reservations/") && path.endsWith("/cancel") && method.equals("POST")) {
                if (!allowed(x,bookingLookups,correlationId)) return;
                Map<String,String> fields=readFields(x);
                allowFields(fields,"phone");
                String receiptPart=path.substring("/api/reservations/".length(),path.length()-"/cancel".length());
                UUID receipt=parseReceipt(receiptPart);
                Reservation row=service.cancel(receipt,fields.getOrDefault("phone",""));
                if (row==null) sendError(x,404,"BOOKING_NOT_FOUND","Không tìm thấy đặt bàn phù hợp.",correlationId);
                else send(x,200,Map.of("receipt",row.receipt().toString(),"status","cancelled"));
            } else if (path.equals("/api/reservations") && method.equals("POST")) {
                if (!allowed(x, creates,correlationId)) return;
                Map<String,String> fields=readFields(x);
                allowFields(fields,"date","time","guests","table","name","phone","note");
                String keyHeader=x.getRequestHeaders().getFirst("Idempotency-Key");
                if(keyHeader==null || !keyHeader.trim().matches("[A-Za-z0-9._:-]{16,128}"))
                throw new HttpProblem(400,"VALIDATION_ERROR","Thiếu hoặc sai Idempotency-Key.");
                UUID receipt=idempotentReceipt(keyHeader.trim());
                send(x,201,publicView(service.reserve(fields,receipt),false));
            } else if (path.equals("/api/staff/reservations") && method.equals("GET")) {
                send(x,200,service.list().stream().map(ReservationController::view).toList());
            } else if (path.matches("/api/staff/confirm/" + UUID_PATH) && method.equals("POST")) {
                UUID id=UUID.fromString(path.substring(path.lastIndexOf('/')+1));
                Reservation row=service.confirm(id);
                if(row==null) send(x,404,Map.of("error","Phiếu không còn trong phiên máy chủ này."));
                else send(x,200,view(row));
            } else send(x,404,Map.of("error","Không tìm thấy API."));
        } catch (HttpProblem e) {
            sendError(x,e.status,e.code,e.getMessage(),correlationId==null?"unknown":correlationId);
        } catch (DuplicateMemberEmailException e) {
            sendError(x,409,"EMAIL_ALREADY_REGISTERED",e.getMessage(),
                correlationId==null?"unknown":correlationId);
        } catch (PersistenceException e) {
            Throwable cause=e.getCause();
            String state=cause instanceof java.sql.SQLException sqlError ? sqlError.getSQLState() : "unknown";
            logFailure("persistence_failure",correlationId,cause);
            System.err.println(Json.encode(Map.of("level","ERROR","event","persistence_failure_detail",
                "correlationId",correlationId==null?"unknown":correlationId,"sqlState",state)));
            sendError(x,503,"DATABASE_UNAVAILABLE","Cơ sở dữ liệu tạm thời không thể xử lý yêu cầu.",
                correlationId==null?"unknown":correlationId);
        } catch (IOException e) {
            logFailure("http_io_failure",correlationId,e);
            throw e;
        } catch (IllegalArgumentException e) {
            sendError(x,400,path.equals("/api/tables")?"INVALID_QUERY":"VALIDATION_ERROR",
                e.getMessage(),correlationId==null?"unknown":correlationId);
        } catch (NoSuchElementException e) {
            sendError(x,404,"NOT_FOUND",e.getMessage(),correlationId==null?"unknown":correlationId);
        } catch (IllegalStateException e) {
            String code=path.endsWith("/cancel")?"CANCELLATION_NOT_ALLOWED":
                e.getMessage()!=null && e.getMessage().startsWith("Idempotency")?"IDEMPOTENCY_CONFLICT":
                path.startsWith("/api/staff/")?"BUSINESS_RULE_VIOLATION":"TABLE_UNAVAILABLE";
            sendError(x,409,code,e.getMessage(),correlationId==null?"unknown":correlationId);
        }
          catch (RuntimeException e) {
              logFailure("request_failure",correlationId,e);
              sendError(x,500,"INTERNAL_ERROR","Máy chủ chưa thể xử lý yêu cầu.",
                  correlationId==null?"unknown":correlationId);
          }
          finally { x.close(); }
    }

    private static UUID parseReceipt(String value) {
        try { return UUID.fromString(value); }
        catch (IllegalArgumentException error) {
            throw new HttpProblem(400,"VALIDATION_ERROR","Mã đặt bàn không hợp lệ.");
        }
    }
}

