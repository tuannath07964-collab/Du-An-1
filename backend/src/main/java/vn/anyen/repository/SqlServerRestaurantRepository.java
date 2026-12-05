package vn.anyen.repository;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.*;
import java.util.*;

public final class SqlServerRestaurantRepository implements RestaurantRepository {
    private static final Set<String> ACTIVE_STATUSES = Set.of("Chờ xác nhận", "Đã xác nhận", "Đang phục vụ");
    private static final Set<String> PAYMENT_METHODS =
        Set.of("Tiền mặt", "Chuyển khoản VietQR", "Thẻ tín dụng", "Ví điện tử");
    private final DataSource dataSource;

    public SqlServerRestaurantRepository(DataSource dataSource) {
        this.dataSource = Objects.requireNonNull(dataSource);
    }

    @Override
    public Map<String, Object> menu() {
        String sql = "SELECT c.id AS category_id,c.ten_danh_muc,d.id AS dish_id,d.ten_mon,d.gia," +
            "d.hinh_anh,d.mo_ta,d.con_phuc_vu FROM dbo.DANH_MUC c " +
            "LEFT JOIN dbo.MON_AN d ON d.danh_muc_id=c.id ORDER BY c.id,d.id";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            Map<Integer, Map<String, Object>> categories = new LinkedHashMap<>();
            while (rows.next()) {
                int categoryId = rows.getInt("category_id");
                Map<String, Object> category = categories.computeIfAbsent(categoryId, id -> {
                    Map<String, Object> value = new LinkedHashMap<>();
                    value.put("id", id);
                    value.put("name", getString(rows, "ten_danh_muc"));
                    value.put("dishes", new ArrayList<Map<String, Object>>());
                    return value;
                });
                int dishId = rows.getInt("dish_id");
                if (!rows.wasNull()) {
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> dishes = (List<Map<String, Object>>) category.get("dishes");
                    dishes.add(mapDish(rows));
                }
            }
            return Map.of("categories", List.copyOf(categories.values()));
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public List<Map<String, Object>> tables() {
        String sql = "SELECT z.id AS zone_id,z.ten_khu_vuc,z.mo_ta,z.con_phuc_vu AS zone_active," +
            "t.id AS table_id,t.so_ban,t.suc_chua,t.trang_thai " +
            "FROM dbo.KHU_VUC z LEFT JOIN dbo.BAN t ON t.khu_vuc_id=z.id " +
            "ORDER BY z.id,t.id";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            Map<Integer, Map<String, Object>> zones = new LinkedHashMap<>();
            while (rows.next()) {
                int id = rows.getInt("zone_id");
                Map<String, Object> zone = zones.computeIfAbsent(id, key -> {
                    Map<String, Object> value = new LinkedHashMap<>();
                    value.put("id", key);
                    value.put("name", getString(rows, "ten_khu_vuc"));
                    value.put("description", getString(rows, "mo_ta"));
                    value.put("active", getBoolean(rows, "zone_active"));
                    value.put("tables", new ArrayList<Map<String, Object>>());
                    return value;
                });
                int tableId = rows.getInt("table_id");
                if (!rows.wasNull()) {
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> tables = (List<Map<String, Object>>) zone.get("tables");
                    Map<String, Object> table = new LinkedHashMap<>();
                    table.put("id", tableId);
                    table.put("code", rows.getString("so_ban"));
                    table.put("capacity", rows.getInt("suc_chua"));
                    table.put("status", rows.getString("trang_thai"));
                    zone.putIfAbsent("tableCount", 0);
                    zone.put("tableCount", (int) zone.get("tableCount") + 1);
                    tables.add(table);
                }
            }
            return List.copyOf(zones.values());
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public List<Map<String, Object>> orders() {
        String sql = orderSelect() + " ORDER BY h.id DESC";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Map<String, Object>> result = new ArrayList<>();
            while (rows.next()) result.add(mapOrder(rows));
            return List.copyOf(result);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public Map<String, Object> order(long orderId) {
        try (Connection connection = dataSource.getConnection()) {
            Map<String, Object> result = findOrder(connection, orderId);
            if (result == null) throw new NoSuchElementException("Không tìm thấy hóa đơn.");
            result.put("items", orderItems(connection, orderId));
            result.put("history", orderHistory(connection, orderId));
            result.put("vouchers", customerVouchers(connection,
                ((Number) result.get("customerId")).intValue(), orderId));
            return result;
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public Map<String, Object> dashboard() {
        String sql = "SELECT " +
            "(SELECT COUNT_BIG(*) FROM dbo.HOA_DON WHERE ngay_dat=CONVERT(date,SYSDATETIME())) AS today_orders," +
            "(SELECT COUNT_BIG(*) FROM dbo.HOA_DON WHERE ngay_dat=CONVERT(date,SYSDATETIME()) AND trang_thai=N'Chờ xác nhận') AS pending_orders," +
            "(SELECT COUNT(*) FROM dbo.BAN) AS table_count," +
            "(SELECT COUNT(*) FROM dbo.KHACH_HANG) AS customer_count," +
            "(SELECT COALESCE(SUM(diem_tich_luy),0) FROM dbo.KHACH_HANG) AS points_total," +
            "(SELECT COALESCE(SUM(tong_thanh_toan),0) FROM dbo.HOA_DON WHERE trang_thai=N'Đã thanh toán' AND CONVERT(date,ngay_thanh_toan)=CONVERT(date,SYSDATETIME())) AS today_revenue," +
            "(SELECT COALESCE(SUM(tong_thanh_toan),0) FROM dbo.HOA_DON WHERE trang_thai=N'Đã thanh toán') AS total_revenue," +
            "(SELECT COALESCE(SUM(tong_thanh_toan),0) FROM dbo.HOA_DON WHERE ngay_dat=CONVERT(date,SYSDATETIME()) AND trang_thai IN (N'Đã xác nhận',N'Đang phục vụ')) AS active_revenue," +
            "(SELECT COUNT(DISTINCT ban_id) FROM dbo.HOA_DON WHERE ngay_dat=CONVERT(date,SYSDATETIME()) AND trang_thai IN (N'Đã xác nhận',N'Đang phục vụ')) AS occupied_tables";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet row = statement.executeQuery()) {
            if (!row.next()) throw new SQLException("Dashboard query returned no result.");
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("today", java.time.LocalDate.now().toString());
            result.put("todayOrders", row.getLong("today_orders"));
            result.put("pendingOrders", row.getLong("pending_orders"));
            result.put("tableCount", row.getInt("table_count"));
            result.put("customerCount", row.getInt("customer_count"));
            result.put("pointsTotal", row.getLong("points_total"));
            result.put("todayRevenue", row.getBigDecimal("today_revenue"));
            result.put("totalRevenue", row.getBigDecimal("total_revenue"));
            result.put("activeRevenue", row.getBigDecimal("active_revenue"));
            result.put("occupiedTables", row.getInt("occupied_tables"));
            result.put("activeOrders", activeOrders(connection));
            result.put("recentHistory", recentHistory(connection));
            return result;
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public List<Map<String, Object>> customers() {
        String sql = "SELECT c.id,c.tai_khoan_id,c.ho_ten,c.so_dien_thoai,c.diem_tich_luy,a.email," +
            "COUNT(DISTINCT h.id) AS visits,COUNT(DISTINCT CASE WHEN w.da_su_dung=0 AND v.con_hieu_luc=1 THEN w.id END) AS voucher_count " +
            "FROM dbo.KHACH_HANG c LEFT JOIN dbo.TAI_KHOAN a ON a.id=c.tai_khoan_id " +
            "LEFT JOIN dbo.HOA_DON h ON h.khach_hang_id=c.id " +
            "LEFT JOIN dbo.VI_VOUCHER w ON w.khach_hang_id=c.id " +
            "LEFT JOIN dbo.VOUCHER v ON v.id=w.voucher_id " +
            "GROUP BY c.id,c.tai_khoan_id,c.ho_ten,c.so_dien_thoai,c.diem_tich_luy,a.email ORDER BY c.id DESC";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Map<String, Object>> result = new ArrayList<>();
            while (rows.next()) {
                Map<String, Object> customer = new LinkedHashMap<>();
                customer.put("id", rows.getInt("id"));
                customer.put("accountId", nullableInt(rows, "tai_khoan_id"));
                customer.put("name", rows.getString("ho_ten"));
                customer.put("phone", rows.getString("so_dien_thoai"));
                customer.put("email", rows.getString("email"));
                customer.put("points", rows.getInt("diem_tich_luy"));
                customer.put("visits", rows.getInt("visits"));
                customer.put("voucherCount", rows.getInt("voucher_count"));
                result.add(customer);
            }
            return List.copyOf(result);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public List<Map<String, Object>> vouchers() {
        String sql = "SELECT id,ma,mo_ta,loai,gia_tri,don_toi_thieu,diem_doi " +
            "FROM dbo.VOUCHER WHERE con_hieu_luc=1 ORDER BY diem_doi,ma";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Map<String, Object>> result = new ArrayList<>();
            while (rows.next()) {
                Map<String, Object> voucher = new LinkedHashMap<>();
                voucher.put("id", rows.getString("id"));
                voucher.put("code", rows.getString("ma"));
                voucher.put("description", rows.getString("mo_ta"));
                voucher.put("type", rows.getString("loai"));
                voucher.put("value", rows.getBigDecimal("gia_tri"));
                voucher.put("minimumOrder", rows.getBigDecimal("don_toi_thieu"));
                voucher.put("pointsCost", rows.getInt("diem_doi"));
                result.add(voucher);
            }
            return List.copyOf(result);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public List<Map<String, Object>> employees() {
        String sql = "SELECT n.id AS employee_id,a.id AS account_id,n.ho_ten,n.so_dien_thoai,n.chuc_vu," +
            "n.ngay_vao_lam,a.email,a.dang_hoat_dong,a.lan_dang_nhap_cuoi,r.ten_vai_tro " +
            "FROM dbo.NHAN_VIEN n JOIN dbo.TAI_KHOAN a ON a.id=n.tai_khoan_id " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id ORDER BY n.id";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Map<String, Object>> result = new ArrayList<>();
            while (rows.next()) result.add(mapEmployee(rows));
            return List.copyOf(result);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public Map<String, Object> addOrderItem(long orderId, int dishId, int quantity) {
        if (quantity < 1) throw new IllegalArgumentException("Số lượng món phải từ 1 trở lên.");
        return inTransaction(connection -> {
            lockOpenOrder(connection, orderId);
            try (PreparedStatement update = connection.prepareStatement(
                "UPDATE dbo.CHI_TIET_HOA_DON SET so_luong=so_luong+? " +
                "WHERE hoa_don_id=? AND mon_an_id=?")) {
                update.setInt(1, quantity);
                update.setLong(2, orderId);
                update.setInt(3, dishId);
                if (update.executeUpdate() == 0) {
                    try (PreparedStatement insert = connection.prepareStatement(
                        "INSERT dbo.CHI_TIET_HOA_DON(hoa_don_id,mon_an_id,so_luong,don_gia) " +
                        "SELECT ?,id,?,gia FROM dbo.MON_AN WHERE id=? AND con_phuc_vu=1")) {
                        insert.setLong(1, orderId);
                        insert.setInt(2, quantity);
                        insert.setInt(3, dishId);
                        if (insert.executeUpdate() != 1)
                            throw new IllegalArgumentException("Món không tồn tại hoặc đang tạm ngưng.");
                    }
                }
            }
            recalculateOrder(connection, orderId);
            return requireOrder(connection, orderId);
        });
    }

    @Override
    public Map<String, Object> setOrderItemQuantity(long orderId, int dishId, int quantity) {
        if (quantity < 1) throw new IllegalArgumentException("Số lượng món phải từ 1 trở lên.");
        return inTransaction(connection -> {
            lockOpenOrder(connection, orderId);
            try (PreparedStatement update = connection.prepareStatement(
                "UPDATE dbo.CHI_TIET_HOA_DON SET so_luong=? WHERE hoa_don_id=? AND mon_an_id=?")) {
                update.setInt(1, quantity);
                update.setLong(2, orderId);
                update.setInt(3, dishId);
                if (update.executeUpdate() != 1) throw new NoSuchElementException("Không tìm thấy món trong hóa đơn.");
            }
            recalculateOrder(connection, orderId);
            return requireOrder(connection, orderId);
        });
    }

    @Override
    public Map<String, Object> removeOrderItem(long orderId, int dishId) {
        return inTransaction(connection -> {
            lockOpenOrder(connection, orderId);
            try (PreparedStatement delete = connection.prepareStatement(
                "DELETE dbo.CHI_TIET_HOA_DON WHERE hoa_don_id=? AND mon_an_id=?")) {
                delete.setLong(1, orderId);
                delete.setInt(2, dishId);
                if (delete.executeUpdate() != 1) throw new NoSuchElementException("Không tìm thấy món trong hóa đơn.");
            }
            recalculateOrder(connection, orderId);
            return requireOrder(connection, orderId);
        });
    }

    @Override
    public Map<String, Object> transitionOrder(long orderId, String status, int actorAccountId) {
        if (!Set.of("Đã xác nhận", "Đang phục vụ", "Đã hủy").contains(status))
            throw new IllegalArgumentException("Trạng thái mới không hợp lệ.");
        return inTransaction(connection -> {
            OrderState old = lockOrder(connection, orderId);
            boolean allowed = switch (old.status()) {
                case "Chờ xác nhận" -> status.equals("Đã xác nhận") || status.equals("Đã hủy");
                case "Đã xác nhận" -> status.equals("Đang phục vụ") || status.equals("Đã hủy");
                case "Đang phục vụ" -> status.equals("Đã hủy");
                default -> false;
            };
            if (!allowed) throw new IllegalStateException("Không thể chuyển từ \"" + old.status() + "\" sang \"" + status + "\".");
            String sql = "UPDATE dbo.HOA_DON SET trang_thai=?," +
                "ngay_xac_nhan=CASE WHEN ? IN (N'Đã xác nhận',N'Đang phục vụ') AND ngay_xac_nhan IS NULL THEN SYSUTCDATETIME() ELSE ngay_xac_nhan END," +
                "nhan_vien_id=COALESCE(nhan_vien_id,(SELECT id FROM dbo.NHAN_VIEN WHERE tai_khoan_id=?))," +
                "ngay_cap_nhat=SYSUTCDATETIME() WHERE id=?";
            try (PreparedStatement update = connection.prepareStatement(sql)) {
                update.setString(1, status);
                update.setString(2, status);
                update.setInt(3, actorAccountId);
                update.setLong(4, orderId);
                update.executeUpdate();
            }
            insertHistory(connection, orderId, actorAccountId, old.status(), status);
            return requireOrder(connection, orderId);
        });
    }

    @Override
    public Map<String, Object> applyVoucher(long orderId, String walletVoucherId) {
        return inTransaction(connection -> {
            OrderState order = lockOpenOrder(connection, orderId);
            if (walletVoucherId == null || walletVoucherId.isBlank()) {
                try (PreparedStatement update = connection.prepareStatement(
                    "UPDATE dbo.HOA_DON SET voucher_vi_id=NULL,ma_voucher=NULL WHERE id=?")) {
                    update.setLong(1, orderId);
                    update.executeUpdate();
                }
                recalculateOrder(connection, orderId);
                return requireOrder(connection, orderId);
            }
            UUID walletId = parseWalletVoucherId(walletVoucherId);
            VoucherState voucher = findWalletVoucher(connection, walletId, order.customerId(), orderId, true);
            BigDecimal subtotal = orderSubtotal(connection, orderId);
            if (subtotal.signum() <= 0) throw new IllegalStateException("Hóa đơn chưa có món để áp dụng voucher.");
            if (subtotal.compareTo(voucher.minimumOrder()) < 0)
                throw new IllegalStateException("Hóa đơn chưa đạt giá trị tối thiểu của voucher.");
            try (PreparedStatement update = connection.prepareStatement(
                "UPDATE dbo.HOA_DON SET voucher_vi_id=?,ma_voucher=? WHERE id=?")) {
                update.setString(1, walletId.toString());
                update.setString(2, voucher.code());
                update.setLong(3, orderId);
                update.executeUpdate();
            }
            recalculateOrder(connection, orderId);
            return requireOrder(connection, orderId);
        });
    }

    @Override
    public Map<String, Object> payOrder(long orderId, String paymentMethod, int actorAccountId) {
        if (!PAYMENT_METHODS.contains(paymentMethod))
            throw new IllegalArgumentException("Phương thức thanh toán không hợp lệ.");
        return inTransaction(connection -> {
            OrderState order = lockOrder(connection, orderId);
            if (!order.status().equals("Đang phục vụ"))
                throw new IllegalStateException("Chỉ thanh toán hóa đơn đang phục vụ.");
            if (order.walletVoucherId() != null) {
                findWalletVoucher(connection, parseWalletVoucherId(order.walletVoucherId()),
                    order.customerId(), orderId, true);
            }
            recalculateOrder(connection, orderId);
            Map<String, Object> current = requireOrder(connection, orderId);
            Object walletValue = current.get("walletVoucherId");
            if (walletValue != null) {
                UUID walletId = parseWalletVoucherId(String.valueOf(walletValue));
                VoucherState voucher = findWalletVoucher(connection, walletId, order.customerId(), orderId, true);
                if (((BigDecimal) current.get("subtotal")).compareTo(voucher.minimumOrder()) < 0)
                    throw new IllegalStateException("Hóa đơn chưa đạt giá trị tối thiểu của voucher.");
                try (PreparedStatement used = connection.prepareStatement(
                    "UPDATE dbo.VI_VOUCHER SET da_su_dung=1,ngay_su_dung=SYSUTCDATETIME(),hoa_don_su_dung_id=? " +
                    "WHERE id=? AND khach_hang_id=? AND da_su_dung=0")) {
                    used.setLong(1, orderId);
                    used.setString(2, walletId.toString());
                    used.setInt(3, order.customerId());
                    if (used.executeUpdate() != 1) throw new IllegalStateException("Voucher đã được sử dụng hoặc không còn khả dụng.");
                }
            }
            try (PreparedStatement update = connection.prepareStatement(
                "UPDATE dbo.HOA_DON SET trang_thai=N'Đã thanh toán',phuong_thuc=?," +
                "nhan_vien_id=COALESCE(nhan_vien_id,(SELECT id FROM dbo.NHAN_VIEN WHERE tai_khoan_id=?))," +
                "ngay_thanh_toan=SYSUTCDATETIME(),ngay_cap_nhat=SYSUTCDATETIME() WHERE id=? AND trang_thai=N'Đang phục vụ'")) {
                update.setString(1, paymentMethod);
                update.setInt(2, actorAccountId);
                update.setLong(3, orderId);
                if (update.executeUpdate() != 1) throw new IllegalStateException("Hóa đơn đã thay đổi; hãy tải lại.");
            }
            insertHistory(connection, orderId, actorAccountId, order.status(), "Đã thanh toán");
            BigDecimal total = (BigDecimal) current.get("total");
            BigDecimal earnedPoints = total.signum() > 0
                ? total.divideToIntegralValue(BigDecimal.valueOf(10_000)).max(BigDecimal.TEN)
                : BigDecimal.ZERO;
            if (earnedPoints.compareTo(BigDecimal.valueOf(Integer.MAX_VALUE)) > 0)
                throw new IllegalStateException("Số điểm thưởng vượt giới hạn hệ thống.");
            int points = earnedPoints.intValueExact();
            if (points > 0) {
                try (PreparedStatement updatePoints = connection.prepareStatement(
                    "UPDATE dbo.KHACH_HANG SET diem_tich_luy=diem_tich_luy+?,ngay_cap_nhat=SYSUTCDATETIME() WHERE id=?")) {
                    updatePoints.setInt(1, points);
                    updatePoints.setInt(2, order.customerId());
                    updatePoints.executeUpdate();
                }
            }
            Map<String, Object> result = requireOrder(connection, orderId);
            result.put("pointsAwarded", points);
            return result;
        });
    }

    @Override
    public Map<String, Object> exchangeVoucher(int customerId, String voucherCode) {
        return inTransaction(connection -> {
            int points;
            try (PreparedStatement member = connection.prepareStatement(
                "SELECT diem_tich_luy,tai_khoan_id FROM dbo.KHACH_HANG WITH (UPDLOCK,HOLDLOCK) WHERE id=?")) {
                member.setInt(1, customerId);
                try (ResultSet row = member.executeQuery()) {
                    if (!row.next()) throw new NoSuchElementException("Không tìm thấy hội viên.");
                    if (row.getObject("tai_khoan_id") == null)
                        throw new IllegalStateException("Khách hàng chưa liên kết tài khoản hội viên.");
                    points = row.getInt("diem_tich_luy");
                }
            }
            UUID voucherId;
            int cost;
            String description;
            try (PreparedStatement offer = connection.prepareStatement(
                "SELECT id,diem_doi,mo_ta FROM dbo.VOUCHER WHERE ma=? AND con_hieu_luc=1")) {
                offer.setString(1, voucherCode);
                try (ResultSet row = offer.executeQuery()) {
                    if (!row.next()) throw new IllegalArgumentException("Mã voucher không hợp lệ hoặc đã ngừng áp dụng.");
                    voucherId = UUID.fromString(row.getString("id"));
                    cost = row.getInt("diem_doi");
                    description = row.getString("mo_ta");
                }
            }
            if (cost < 1) throw new IllegalStateException("Voucher này không thể đổi bằng điểm.");
            if (points < cost) throw new IllegalStateException("Hội viên chưa đủ điểm để đổi voucher.");
            try (PreparedStatement deduct = connection.prepareStatement(
                "UPDATE dbo.KHACH_HANG SET diem_tich_luy=diem_tich_luy-?,ngay_cap_nhat=SYSUTCDATETIME() " +
                "WHERE id=? AND diem_tich_luy>=?")) {
                deduct.setInt(1, cost);
                deduct.setInt(2, customerId);
                deduct.setInt(3, cost);
                if (deduct.executeUpdate() != 1) throw new IllegalStateException("Điểm đã thay đổi; hãy tải lại.");
            }
            UUID walletId = UUID.randomUUID();
            try (PreparedStatement insert = connection.prepareStatement(
                "INSERT dbo.VI_VOUCHER(id,khach_hang_id,voucher_id) VALUES(?,?,?)")) {
                insert.setString(1, walletId.toString());
                insert.setInt(2, customerId);
                insert.setString(3, voucherId.toString());
                insert.executeUpdate();
            }
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("customerId", customerId);
            result.put("walletVoucherId", walletId.toString());
            result.put("voucherCode", voucherCode);
            result.put("description", description);
            result.put("pointsSpent", cost);
            result.put("pointsBalance", points - cost);
            return result;
        });
    }

    @Override
    public Map<String, Object> createEmployee(Map<String, String> fields, String passwordHash) {
        return inTransaction(connection -> {
            int roleId = staffRoleId(connection, fields.get("role"));
            int accountId;
            try (PreparedStatement account = connection.prepareStatement(
                "INSERT dbo.TAI_KHOAN(vai_tro_id,email,mat_khau_hash) VALUES(?,?,?)",
                Statement.RETURN_GENERATED_KEYS)) {
                account.setInt(1, roleId);
                account.setString(2, fields.get("email"));
                account.setString(3, passwordHash);
                account.executeUpdate();
                try (ResultSet key = account.getGeneratedKeys()) {
                    if (!key.next()) throw new SQLException("Employee account insert returned no key.");
                    accountId = key.getInt(1);
                }
            }
            int employeeId;
            try (PreparedStatement employee = connection.prepareStatement(
                "INSERT dbo.NHAN_VIEN(tai_khoan_id,ho_ten,so_dien_thoai,chuc_vu,ngay_vao_lam) " +
                "VALUES(?,?,?,?,CONVERT(date,SYSDATETIME()))", Statement.RETURN_GENERATED_KEYS)) {
                employee.setInt(1, accountId);
                employee.setString(2, fields.get("name"));
                employee.setString(3, emptyToNull(fields.get("phone")));
                employee.setString(4, emptyToNull(fields.get("jobTitle")));
                employee.executeUpdate();
                try (ResultSet key = employee.getGeneratedKeys()) {
                    if (!key.next()) throw new SQLException("Employee insert returned no key.");
                    employeeId = key.getInt(1);
                }
            }
            return findEmployee(connection, employeeId);
        });
    }

    @Override
    public Map<String, Object> updateEmployee(int employeeId, Map<String, String> fields, String passwordHash) {
        return inTransaction(connection -> {
            try (PreparedStatement lock = connection.prepareStatement(
                "SELECT a.id FROM dbo.NHAN_VIEN n WITH (UPDLOCK,HOLDLOCK) " +
                "JOIN dbo.TAI_KHOAN a ON a.id=n.tai_khoan_id WHERE n.id=?")) {
                lock.setInt(1, employeeId);
                try (ResultSet row = lock.executeQuery()) {
                    if (!row.next()) throw new NoSuchElementException("Không tìm thấy nhân viên.");
                }
            }
            int roleId = staffRoleId(connection, fields.get("role"));
            String sql = "UPDATE n SET ho_ten=?,so_dien_thoai=?,chuc_vu=? " +
                "FROM dbo.NHAN_VIEN n WHERE n.id=?";
            try (PreparedStatement update = connection.prepareStatement(sql)) {
                update.setString(1, fields.get("name"));
                update.setString(2, emptyToNull(fields.get("phone")));
                update.setString(3, emptyToNull(fields.get("jobTitle")));
                update.setInt(4, employeeId);
                update.executeUpdate();
            }
            String accountSql = "UPDATE a SET vai_tro_id=?,dang_hoat_dong=?,ngay_cap_nhat=SYSUTCDATETIME()" +
                (passwordHash == null ? "" : ",mat_khau_hash=?") +
                " FROM dbo.TAI_KHOAN a JOIN dbo.NHAN_VIEN n ON n.tai_khoan_id=a.id WHERE n.id=?";
            try (PreparedStatement update = connection.prepareStatement(accountSql)) {
                update.setInt(1, roleId);
                update.setBoolean(2, Boolean.parseBoolean(fields.get("active")));
                if (passwordHash == null) update.setInt(3, employeeId);
                else {
                    update.setString(3, passwordHash);
                    update.setInt(4, employeeId);
                }
                update.executeUpdate();
            }
            return findEmployee(connection, employeeId);
        });
    }

    private List<Map<String, Object>> activeOrders(Connection connection) throws SQLException {
        String sql = orderSelect() + " WHERE h.trang_thai IN (N'Chờ xác nhận',N'Đã xác nhận',N'Đang phục vụ') ORDER BY h.id DESC";
        try (PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Map<String, Object>> result = new ArrayList<>();
            while (rows.next()) result.add(mapOrder(rows));
            return result;
        }
    }

    private List<Map<String, Object>> recentHistory(Connection connection) throws SQLException {
        String sql = "SELECT TOP (10) l.hoa_don_id,l.trang_thai_cu,l.trang_thai_moi,l.thoi_gian," +
            "COALESCE(n.ho_ten,a.email,N'Hệ thống') AS actor_name " +
            "FROM dbo.LICH_SU_HOA_DON l LEFT JOIN dbo.TAI_KHOAN a ON a.id=l.nguoi_thuc_hien_id " +
            "LEFT JOIN dbo.NHAN_VIEN n ON n.tai_khoan_id=a.id ORDER BY l.id DESC";
        try (PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Map<String, Object>> result = new ArrayList<>();
            while (rows.next()) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("orderId", rows.getLong("hoa_don_id"));
                item.put("previousStatus", rows.getString("trang_thai_cu"));
                item.put("status", rows.getString("trang_thai_moi"));
                item.put("time", rows.getTimestamp("thoi_gian").toLocalDateTime().toString());
                item.put("actor", rows.getString("actor_name"));
                result.add(item);
            }
            return result;
        }
    }

    private Map<String, Object> findOrder(Connection connection, long orderId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(orderSelect() + " WHERE h.id=?")) {
            statement.setLong(1, orderId);
            try (ResultSet row = statement.executeQuery()) {
                return row.next() ? mapOrder(row) : null;
            }
        }
    }

    private static String orderSelect() {
        return "SELECT h.id,h.ma_dat_ban,h.khach_hang_id,h.nhan_vien_id,h.ban_id,b.so_ban," +
            "z.ten_khu_vuc,h.ten_lien_he,h.sdt_lien_he,h.ngay_dat,h.gio_den,h.so_nguoi,h.ghi_chu," +
            "h.ma_voucher,h.voucher_vi_id,h.tong_tien_goc,h.tien_giam,h.tong_thanh_toan," +
            "h.phuong_thuc,h.trang_thai,h.ngay_xac_nhan,h.ngay_thanh_toan," +
            "(SELECT COUNT(*) FROM dbo.CHI_TIET_HOA_DON d WHERE d.hoa_don_id=h.id) AS item_count " +
            "FROM dbo.HOA_DON h JOIN dbo.BAN b ON b.id=h.ban_id " +
            "JOIN dbo.KHU_VUC z ON z.id=b.khu_vuc_id";
    }

    private static Map<String, Object> mapOrder(ResultSet row) throws SQLException {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", row.getLong("id"));
        result.put("bookingCode", row.getString("ma_dat_ban"));
        result.put("customerId", row.getInt("khach_hang_id"));
        result.put("employeeId", nullableInt(row, "nhan_vien_id"));
        result.put("tableId", row.getInt("ban_id"));
        result.put("tableCode", row.getString("so_ban"));
        result.put("zoneName", row.getString("ten_khu_vuc"));
        result.put("name", row.getString("ten_lien_he"));
        result.put("phone", row.getString("sdt_lien_he"));
        result.put("date", row.getDate("ngay_dat").toLocalDate().toString());
        result.put("time", row.getTime("gio_den").toLocalTime().toString());
        result.put("guestCount", row.getInt("so_nguoi"));
        result.put("note", row.getString("ghi_chu"));
        result.put("voucherCode", row.getString("ma_voucher"));
        result.put("walletVoucherId", row.getString("voucher_vi_id"));
        result.put("subtotal", row.getBigDecimal("tong_tien_goc"));
        result.put("discount", row.getBigDecimal("tien_giam"));
        result.put("total", row.getBigDecimal("tong_thanh_toan"));
        result.put("paymentMethod", row.getString("phuong_thuc"));
        result.put("status", row.getString("trang_thai"));
        result.put("confirmedAt", timestampString(row, "ngay_xac_nhan"));
        result.put("paidAt", timestampString(row, "ngay_thanh_toan"));
        result.put("itemCount", row.getInt("item_count"));
        return result;
    }

    private List<Map<String, Object>> orderItems(Connection connection, long orderId) throws SQLException {
        String sql = "SELECT d.mon_an_id,COALESCE(m.ten_mon,N'Món đã ngừng kinh doanh') AS ten_mon," +
            "d.so_luong,d.don_gia,d.thanh_tien FROM dbo.CHI_TIET_HOA_DON d " +
            "LEFT JOIN dbo.MON_AN m ON m.id=d.mon_an_id WHERE d.hoa_don_id=? ORDER BY d.id";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setLong(1, orderId);
            try (ResultSet rows = statement.executeQuery()) {
                List<Map<String, Object>> result = new ArrayList<>();
                while (rows.next()) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("dishId", rows.getInt("mon_an_id"));
                    item.put("name", rows.getString("ten_mon"));
                    item.put("quantity", rows.getInt("so_luong"));
                    item.put("unitPrice", rows.getBigDecimal("don_gia"));
                    item.put("lineTotal", rows.getBigDecimal("thanh_tien"));
                    result.add(item);
                }
                return result;
            }
        }
    }

    private List<Map<String, Object>> orderHistory(Connection connection, long orderId) throws SQLException {
        String sql = "SELECT l.trang_thai_cu,l.trang_thai_moi,l.thoi_gian," +
            "COALESCE(n.ho_ten,a.email,N'Hệ thống') AS actor_name " +
            "FROM dbo.LICH_SU_HOA_DON l LEFT JOIN dbo.TAI_KHOAN a ON a.id=l.nguoi_thuc_hien_id " +
            "LEFT JOIN dbo.NHAN_VIEN n ON n.tai_khoan_id=a.id WHERE l.hoa_don_id=? ORDER BY l.id";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setLong(1, orderId);
            try (ResultSet rows = statement.executeQuery()) {
                List<Map<String, Object>> result = new ArrayList<>();
                while (rows.next()) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("previousStatus", rows.getString("trang_thai_cu"));
                    item.put("status", rows.getString("trang_thai_moi"));
                    item.put("time", rows.getTimestamp("thoi_gian").toLocalDateTime().toString());
                    item.put("actor", rows.getString("actor_name"));
                    result.add(item);
                }
                return result;
            }
        }
    }

    private List<Map<String, Object>> customerVouchers(Connection connection, int customerId, long orderId)
        throws SQLException {
        String sql = "SELECT w.id,v.ma,v.mo_ta,v.loai,v.gia_tri,v.don_toi_thieu FROM dbo.VI_VOUCHER w " +
            "JOIN dbo.VOUCHER v ON v.id=w.voucher_id " +
            "WHERE w.khach_hang_id=? AND w.da_su_dung=0 AND v.con_hieu_luc=1 " +
            "AND (w.hoa_don_su_dung_id IS NULL) " +
            "AND (w.id=(SELECT voucher_vi_id FROM dbo.HOA_DON WHERE id=?) OR NOT EXISTS " +
            "(SELECT 1 FROM dbo.HOA_DON other WHERE other.voucher_vi_id=w.id " +
            "AND other.id<>? AND other.trang_thai<>N'Đã hủy')) ORDER BY w.ngay_nhan DESC";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, customerId);
            statement.setLong(2, orderId);
            statement.setLong(3, orderId);
            try (ResultSet rows = statement.executeQuery()) {
                List<Map<String, Object>> result = new ArrayList<>();
                while (rows.next()) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("walletId", rows.getString("id"));
                    item.put("code", rows.getString("ma"));
                    item.put("description", rows.getString("mo_ta"));
                    item.put("type", rows.getString("loai"));
                    item.put("value", rows.getBigDecimal("gia_tri"));
                    item.put("minimumOrder", rows.getBigDecimal("don_toi_thieu"));
                    result.add(item);
                }
                return result;
            }
        }
    }

    private static Map<String, Object> mapDish(ResultSet row) throws SQLException {
        Map<String, Object> dish = new LinkedHashMap<>();
        dish.put("id", row.getInt("dish_id"));
        dish.put("name", row.getString("ten_mon"));
        dish.put("price", row.getBigDecimal("gia"));
        dish.put("image", row.getString("hinh_anh"));
        dish.put("description", row.getString("mo_ta"));
        dish.put("available", row.getBoolean("con_phuc_vu"));
        return dish;
    }

    private static Map<String, Object> mapEmployee(ResultSet row) throws SQLException {
        Map<String, Object> employee = new LinkedHashMap<>();
        employee.put("id", row.getInt("employee_id"));
        employee.put("accountId", row.getInt("account_id"));
        employee.put("name", row.getString("ho_ten"));
        employee.put("phone", row.getString("so_dien_thoai"));
        employee.put("jobTitle", row.getString("chuc_vu"));
        employee.put("email", row.getString("email"));
        employee.put("active", row.getBoolean("dang_hoat_dong"));
        employee.put("role", row.getString("ten_vai_tro"));
        employee.put("lastLogin", timestampString(row, "lan_dang_nhap_cuoi"));
        java.sql.Date hired = row.getDate("ngay_vao_lam");
        employee.put("hiredAt", hired == null ? null : hired.toLocalDate().toString());
        return employee;
    }

    private Map<String, Object> findEmployee(Connection connection, int employeeId) throws SQLException {
        String sql = "SELECT n.id AS employee_id,a.id AS account_id,n.ho_ten,n.so_dien_thoai,n.chuc_vu," +
            "n.ngay_vao_lam,a.email,a.dang_hoat_dong,a.lan_dang_nhap_cuoi,r.ten_vai_tro " +
            "FROM dbo.NHAN_VIEN n JOIN dbo.TAI_KHOAN a ON a.id=n.tai_khoan_id " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id WHERE n.id=?";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, employeeId);
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) throw new NoSuchElementException("Không tìm thấy nhân viên.");
                return mapEmployee(row);
            }
        }
    }

    private Map<String, Object> requireOrder(Connection connection, long orderId) throws SQLException {
        Map<String, Object> result = findOrder(connection, orderId);
        if (result == null) throw new NoSuchElementException("Không tìm thấy hóa đơn.");
        result.put("items", orderItems(connection, orderId));
        result.put("history", orderHistory(connection, orderId));
        result.put("vouchers", customerVouchers(connection,
            ((Number) result.get("customerId")).intValue(), orderId));
        return result;
    }

    private static OrderState lockOpenOrder(Connection connection, long orderId) throws SQLException {
        OrderState state = lockOrder(connection, orderId);
        if (!Set.of("Đã xác nhận", "Đang phục vụ").contains(state.status()))
            throw new IllegalStateException("Chỉ chỉnh sửa hóa đơn đã xác nhận hoặc đang phục vụ.");
        return state;
    }

    private static OrderState lockOrder(Connection connection, long orderId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "SELECT id,khach_hang_id,trang_thai,voucher_vi_id " +
            "FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) WHERE id=?")) {
            statement.setLong(1, orderId);
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) throw new NoSuchElementException("Không tìm thấy hóa đơn.");
                return new OrderState(row.getLong("id"), row.getInt("khach_hang_id"),
                    row.getString("trang_thai"), row.getString("voucher_vi_id"));
            }
        }
    }

    private static BigDecimal orderSubtotal(Connection connection, long orderId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "SELECT COALESCE(SUM(thanh_tien),0) FROM dbo.CHI_TIET_HOA_DON WHERE hoa_don_id=?")) {
            statement.setLong(1, orderId);
            try (ResultSet row = statement.executeQuery()) {
                row.next();
                return row.getBigDecimal(1);
            }
        }
    }

    private static void recalculateOrder(Connection connection, long orderId) throws SQLException {
        BigDecimal subtotal = orderSubtotal(connection, orderId);
        BigDecimal discount = BigDecimal.ZERO;
        String code = null;
        UUID walletId = null;
        try (PreparedStatement statement = connection.prepareStatement(
            "SELECT w.id,v.ma,v.loai,v.gia_tri,v.don_toi_thieu,v.con_hieu_luc,w.da_su_dung " +
            "FROM dbo.HOA_DON h JOIN dbo.VI_VOUCHER w ON w.id=h.voucher_vi_id " +
            "JOIN dbo.VOUCHER v ON v.id=w.voucher_id WHERE h.id=?")) {
            statement.setLong(1, orderId);
            try (ResultSet row = statement.executeQuery()) {
                if (row.next()) {
                    BigDecimal minimum = row.getBigDecimal("don_toi_thieu");
                    if (row.getBoolean("con_hieu_luc") && !row.getBoolean("da_su_dung") &&
                        subtotal.signum() > 0 && subtotal.compareTo(minimum) >= 0) {
                        code = row.getString("ma");
                        walletId = UUID.fromString(row.getString("id"));
                        BigDecimal value = row.getBigDecimal("gia_tri");
                        BigDecimal raw = row.getString("loai").equalsIgnoreCase("percent")
                            ? subtotal.multiply(value).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                            : value;
                        discount = raw.min(subtotal);
                    }
                }
            }
        }
        if (code == null) {
            try (PreparedStatement detach = connection.prepareStatement(
                "UPDATE dbo.HOA_DON SET voucher_vi_id=NULL,ma_voucher=NULL WHERE id=?")) {
                detach.setLong(1, orderId);
                detach.executeUpdate();
            }
        }
        try (PreparedStatement update = connection.prepareStatement(
            "UPDATE dbo.HOA_DON SET tong_tien_goc=?,tien_giam=?,tong_thanh_toan=?,ma_voucher=?," +
            "voucher_vi_id=?,ngay_cap_nhat=SYSUTCDATETIME() WHERE id=?")) {
            update.setBigDecimal(1, subtotal);
            update.setBigDecimal(2, discount);
            update.setBigDecimal(3, subtotal.subtract(discount));
            update.setString(4, code);
            if (walletId == null) update.setNull(5, Types.CHAR);
            else update.setString(5, walletId.toString());
            update.setLong(6, orderId);
            update.executeUpdate();
        }
    }

    private static VoucherState findWalletVoucher(Connection connection, UUID walletId, int customerId,
                                                  long orderId, boolean lock) throws SQLException {
        String sql = "SELECT v.ma,v.loai,v.gia_tri,v.don_toi_thieu FROM dbo.VI_VOUCHER w WITH (UPDLOCK,HOLDLOCK) " +
            "JOIN dbo.VOUCHER v ON v.id=w.voucher_id " +
            "WHERE w.id=? AND w.khach_hang_id=? AND w.da_su_dung=0 AND w.hoa_don_su_dung_id IS NULL " +
            "AND v.con_hieu_luc=1 AND NOT EXISTS (SELECT 1 FROM dbo.HOA_DON other " +
            "WHERE other.voucher_vi_id=w.id AND other.id<>? AND other.trang_thai<>N'Đã hủy')";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, walletId.toString());
            statement.setInt(2, customerId);
            statement.setLong(3, orderId);
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) throw new IllegalStateException("Voucher không còn khả dụng trong ví hội viên.");
                return new VoucherState(row.getString("ma"), row.getString("loai"),
                    row.getBigDecimal("gia_tri"), row.getBigDecimal("don_toi_thieu"));
            }
        }
    }

    private static void insertHistory(Connection connection, long orderId, int actorAccountId,
                                      String previous, String next) throws SQLException {
        try (PreparedStatement history = connection.prepareStatement(
            "INSERT dbo.LICH_SU_HOA_DON(hoa_don_id,nguoi_thuc_hien_id,trang_thai_cu,trang_thai_moi) VALUES(?,?,?,?)")) {
            history.setLong(1, orderId);
            history.setInt(2, actorAccountId);
            history.setString(3, previous);
            history.setString(4, next);
            history.executeUpdate();
        }
    }

    private static int staffRoleId(Connection connection, String roleName) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "SELECT id FROM dbo.VAI_TRO WHERE ten_vai_tro=? AND ten_vai_tro IN (N'Quản lý',N'Nhân viên')")) {
            statement.setString(1, roleName);
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) throw new IllegalArgumentException("Vai trò nhân viên không hợp lệ.");
                return row.getInt(1);
            }
        }
    }

    private static UUID parseWalletVoucherId(String value) {
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException error) {
            throw new IllegalArgumentException("Mã voucher trong ví không hợp lệ.");
        }
    }

    private static String emptyToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static Integer nullableInt(ResultSet row, String name) throws SQLException {
        int value = row.getInt(name);
        return row.wasNull() ? null : value;
    }

    private static String timestampString(ResultSet row, String name) throws SQLException {
        Timestamp value = row.getTimestamp(name);
        return value == null ? null : value.toLocalDateTime().toString();
    }

    private static String getString(ResultSet row, String name) {
        try {
            return row.getString(name);
        } catch (SQLException error) {
            throw new IllegalStateException(error);
        }
    }

    private static boolean getBoolean(ResultSet row, String name) {
        try {
            return row.getBoolean(name);
        } catch (SQLException error) {
            throw new IllegalStateException(error);
        }
    }

    private <T> T inTransaction(SqlWork<T> work) {
        try (Connection connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try {
                T result = work.run(connection);
                connection.commit();
                return result;
            } catch (SQLException | RuntimeException error) {
                try {
                    connection.rollback();
                } catch (SQLException rollbackError) {
                    error.addSuppressed(rollbackError);
                }
                throw error;
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    private static PersistenceException persistenceFailure(SQLException error) {
        return new PersistenceException("Không thể hoàn tất thao tác quản trị nhà hàng.", error);
    }

    @FunctionalInterface
    private interface SqlWork<T> {
        T run(Connection connection) throws SQLException;
    }

    private record OrderState(long id, int customerId, String status, String walletVoucherId) {}
    private record VoucherState(String code, String type, BigDecimal value, BigDecimal minimumOrder) {}
}
