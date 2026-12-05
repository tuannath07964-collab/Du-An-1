package vn.anyen.repository;

import vn.anyen.model.Reservation;
import vn.anyen.model.DiningTable;
import vn.anyen.model.TodayBoard;
import javax.sql.DataSource;
import java.sql.*;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

public final class SqlServerReservationStore implements ReservationStore {
    private static final String ACTIVE = "N'Chờ xác nhận',N'Đã xác nhận',N'Đang phục vụ'";
    private final DataSource dataSource;

    public SqlServerReservationStore(DataSource dataSource) {
        this.dataSource = Objects.requireNonNull(dataSource);
    }

    @Override
    public List<DiningTable> tables() {
        String sql = "SELECT b.so_ban,b.suc_chua,kv.ten_khu_vuc,kv.id AS khu_vuc_id FROM dbo.BAN b " +
            "JOIN dbo.KHU_VUC kv ON kv.id=b.khu_vuc_id " +
            "WHERE b.trang_thai<>N'Bảo trì' AND kv.con_phuc_vu=1 ORDER BY kv.id,b.so_ban";
        try (Connection connection=dataSource.getConnection();
             PreparedStatement statement=connection.prepareStatement(sql);
             ResultSet rows=statement.executeQuery()) {
            List<DiningTable> result=new ArrayList<>();
            while(rows.next()) result.add(new DiningTable(
                rows.getString("so_ban"),rows.getString("ten_khu_vuc"),rows.getInt("suc_chua"),
                rows.getInt("khu_vuc_id")));
            return List.copyOf(result);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public TodayBoard todayBoard(LocalDate date) {
        String sql="SELECT b.so_ban,b.suc_chua,b.trang_thai,kv.ten_khu_vuc,kv.con_phuc_vu," +
            "COUNT(h.id) AS reservation_count," +
            "COALESCE(SUM(h.so_nguoi),0) AS guest_count," +
            "COALESCE(SUM(CASE WHEN h.trang_thai=N'Chờ xác nhận' THEN 1 ELSE 0 END),0) AS pending_count," +
            "MAX(CASE h.trang_thai WHEN N'Đang phục vụ' THEN 3 WHEN N'Đã xác nhận' THEN 2 " +
            "WHEN N'Chờ xác nhận' THEN 1 ELSE 0 END) AS status_priority," +
            "MAX(CASE WHEN h.trang_thai=N'Đang phục vụ' THEN 1 ELSE 0 END) AS serving " +
            "FROM dbo.BAN b JOIN dbo.KHU_VUC kv ON kv.id=b.khu_vuc_id " +
            "LEFT JOIN dbo.HOA_DON h ON h.ban_id=b.id AND h.ngay_dat=? AND h.trang_thai<>N'Đã hủy' " +
            "GROUP BY b.id,b.so_ban,b.suc_chua,b.trang_thai,kv.id,kv.ten_khu_vuc,kv.con_phuc_vu " +
            "ORDER BY kv.id,b.so_ban";
        int reservations=0;
        int pending=0;
        int guests=0;
        int busy=0;
        List<TodayBoard.TableSummary> tables=new ArrayList<>();
        try (Connection connection=dataSource.getConnection();
             PreparedStatement statement=connection.prepareStatement(sql)) {
            statement.setDate(1,java.sql.Date.valueOf(date));
            try (ResultSet rows=statement.executeQuery()) {
                while (rows.next()) {
                    int tableReservations=rows.getInt("reservation_count");
                    int tableGuests=rows.getInt("guest_count");
                    int tablePending=rows.getInt("pending_count");
                    boolean serving=rows.getBoolean("serving");
                    int priority=rows.getInt("status_priority");
                    String tableStatus=rows.getString("trang_thai");
                    String status=tableStatus.equals("Bảo trì") ? "maintenance" :
                        !rows.getBoolean("con_phuc_vu") ? "unavailable" :
                        serving ? "serving" : priority==2 ? "confirmed" :
                        priority==1 ? "pending" : "free";
                    tables.add(new TodayBoard.TableSummary(rows.getString("so_ban"),
                        rows.getString("ten_khu_vuc"),rows.getInt("suc_chua"),status,
                        tableReservations,tableGuests));
                    reservations+=tableReservations;
                    pending+=tablePending;
                    guests+=tableGuests;
                    if (priority>=2) busy++;
                }
            }
            return new TodayBoard(date,reservations,pending,busy,guests,tables);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public boolean reserve(Reservation proposed, Duration duration) {
        for (int attempt=0;attempt<2;attempt++) {
            try (Connection connection = dataSource.getConnection()) {
                connection.setAutoCommit(false);
                connection.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE);
                try {
                    Reservation existing = find(connection, proposed.receipt(), true);
                    if (existing != null) {
                        connection.commit();
                        return existing.equals(proposed);
                    }
                    int tableId = tableId(connection, proposed.table());
                    if (conflicts(connection, tableId, proposed.arrival(), duration)) {
                        connection.rollback();
                        return false;
                    }
                    int customerId = insertCustomer(connection, proposed);
                    long invoiceId = insertInvoice(connection, tableId, customerId, proposed);
                    insertHistory(connection, invoiceId);
                    connection.commit();
                    return true;
                } catch (SQLException | RuntimeException error) {
                    rollback(connection, error);
                    if (error instanceof SQLException sqlError && isReceiptConflict(sqlError)) {
                        Reservation replay=find(connection, proposed.receipt(), false);
                        if (replay!=null) return replay.equals(proposed);
                        if (attempt==0) continue;
                    }
                    throw error;
                }
            } catch (SQLException error) {
                throw persistenceFailure(error);
            }
        }
        throw new PersistenceException("Reservation retry was exhausted.",
            new SQLException("A concurrent reservation conflict could not be resolved."));
    }

    @Override
    public Map<String, String> occupied(LocalDateTime slot, Duration duration) {
        String sql = "SELECT b.so_ban,h.gio_den,h.ngay_dat,h.trang_thai FROM dbo.HOA_DON h " +
            "JOIN dbo.BAN b ON b.id=h.ban_id WHERE h.ngay_dat BETWEEN ? AND ? AND h.trang_thai IN (" + ACTIVE + ")";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setDate(1, java.sql.Date.valueOf(slot.toLocalDate().minusDays(1)));
            statement.setDate(2, java.sql.Date.valueOf(slot.toLocalDate().plusDays(1)));
            Map<String, String> occupied = new HashMap<>();
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    LocalDateTime arrival = rows.getDate("ngay_dat").toLocalDate()
                        .atTime(rows.getTime("gio_den").toLocalTime());
                    if (overlaps(slot, arrival, duration)) {
                        String code = rows.getString("so_ban");
                        String status = rows.getString("trang_thai").equals("Chờ xác nhận") ? "pending" : "confirmed";
                        occupied.merge(code, status, (left, right) ->
                            left.equals("confirmed") || right.equals("confirmed") ? "confirmed" : "pending");
                    }
                }
            }
            return occupied;
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public List<Reservation> list() {
        String sql = selectReservations(false) + " ORDER BY h.id";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {
            List<Reservation> result = new ArrayList<>();
            while (rows.next()) result.add(map(rows));
            return List.copyOf(result);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public Reservation find(UUID receipt) {
        try (Connection connection = dataSource.getConnection()) {
            return find(connection, receipt, false);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public Reservation confirm(UUID receipt) {
        try (Connection connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try {
                Reservation row = find(connection, receipt, true);
                if (row == null || row.confirmed() || row.cancelled()) {
                    connection.commit();
                    return row;
                }

                try (PreparedStatement update = connection.prepareStatement(
                    "UPDATE dbo.HOA_DON SET trang_thai=N'Đã xác nhận',ngay_xac_nhan=SYSUTCDATETIME()," +
                    "ngay_cap_nhat=SYSUTCDATETIME() WHERE ma_dat_ban=? AND trang_thai=N'Chờ xác nhận'")) {
                    update.setString(1, receipt.toString());
                    if (update.executeUpdate() == 1) {
                        try (PreparedStatement history = connection.prepareStatement(
                            "INSERT dbo.LICH_SU_HOA_DON(hoa_don_id,nguoi_thuc_hien_id,trang_thai_cu,trang_thai_moi) " +
                            "SELECT id,NULL,N'Chờ xác nhận',N'Đã xác nhận' FROM dbo.HOA_DON WHERE ma_dat_ban=?")) {
                            history.setString(1, receipt.toString());
                            history.executeUpdate();
                        }
                    }
                }
                Reservation confirmed = find(connection, receipt, false);
                connection.commit();
                return confirmed;
            } catch (SQLException | RuntimeException error) {
                rollback(connection, error);
                throw error;
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public Reservation cancel(UUID receipt, String normalizedPhone) {
        try (Connection connection=dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try {
                Reservation row=find(connection,receipt,true);
                if (row==null || !constantTimeEquals(row.phone(),normalizedPhone)) {
                    connection.commit();
                    return null;
                }
                if (row.cancelled()) {
                    connection.commit();
                    return row;
                }
                if (row.confirmed()) throw new IllegalStateException("Chỉ có thể hủy đơn đang chờ xác nhận.");
                try (PreparedStatement update=connection.prepareStatement(
                    "UPDATE dbo.HOA_DON SET trang_thai=N'Đã hủy',ngay_cap_nhat=SYSUTCDATETIME() " +
                    "WHERE ma_dat_ban=? AND trang_thai=N'Chờ xác nhận'")) {
                    update.setString(1,receipt.toString());
                    if (update.executeUpdate()!=1) {
                        Reservation latest=find(connection,receipt,false);
                        if (latest==null || !latest.cancelled())
                            throw new IllegalStateException("Đơn đặt bàn đã thay đổi; vui lòng tải lại.");
                    } else {
                        try (PreparedStatement history=connection.prepareStatement(
                            "INSERT dbo.LICH_SU_HOA_DON(hoa_don_id,nguoi_thuc_hien_id,trang_thai_cu,trang_thai_moi) " +
                            "SELECT id,NULL,N'Chờ xác nhận',N'Đã hủy' FROM dbo.HOA_DON WHERE ma_dat_ban=?")) {
                            history.setString(1,receipt.toString());
                            history.executeUpdate();
                        }
                    }
                }
                Reservation cancelled=find(connection,receipt,false);
                connection.commit();
                return cancelled;
            } catch (SQLException | RuntimeException error) {
                rollback(connection,error);
                throw error;
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    private int tableId(Connection connection, String code) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "SELECT b.id FROM dbo.BAN b WITH (UPDLOCK,HOLDLOCK) " +
            "JOIN dbo.KHU_VUC kv ON kv.id=b.khu_vuc_id " +
            "WHERE b.so_ban=? AND b.trang_thai<>N'Bảo trì' AND kv.con_phuc_vu=1")) {
            statement.setString(1, code);
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) throw new IllegalStateException("Bàn không còn khả dụng.");
                return row.getInt(1);
            }
        }
    }

    private static boolean conflicts(Connection connection, int tableId, LocalDateTime proposed,
                                     Duration duration) throws SQLException {
        String sql = "SELECT ngay_dat,gio_den FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) " +
            "WHERE ban_id=? AND ngay_dat BETWEEN ? AND ? AND trang_thai IN (" + ACTIVE + ")";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, tableId);
            statement.setDate(2, java.sql.Date.valueOf(proposed.toLocalDate().minusDays(1)));
            statement.setDate(3, java.sql.Date.valueOf(proposed.toLocalDate().plusDays(1)));
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    LocalDateTime existing = rows.getDate("ngay_dat").toLocalDate()
                        .atTime(rows.getTime("gio_den").toLocalTime());
                    if (overlaps(proposed, existing, duration)) return true;
                }
            }
            return false;
        }
    }

    private static boolean overlaps(LocalDateTime left, LocalDateTime right, Duration duration) {
        return left.isBefore(right.plus(duration)) && right.isBefore(left.plus(duration));
    }

    private static int insertCustomer(Connection connection, Reservation reservation) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "INSERT dbo.KHACH_HANG(tai_khoan_id,ho_ten,so_dien_thoai,diem_tich_luy) VALUES(NULL,?,?,0)",
            Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, reservation.name());
            statement.setString(2, reservation.phone());
            statement.executeUpdate();
            try (ResultSet key = statement.getGeneratedKeys()) {
                if (!key.next()) throw new SQLException("Customer insert did not return an ID.");
                return key.getInt(1);
            }
        }
    }

    private static long insertInvoice(Connection connection, int tableId, int customerId,
                                      Reservation reservation) throws SQLException {
        String sql = "INSERT dbo.HOA_DON(khach_hang_id,ban_id,ma_dat_ban,ten_lien_he,sdt_lien_he," +
            "ngay_dat,gio_den,so_nguoi,ghi_chu,trang_thai) VALUES(?,?,?,?,?,?,?,?,?,N'Chờ xác nhận')";
        try (PreparedStatement statement = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            statement.setInt(1, customerId);
            statement.setInt(2, tableId);
            statement.setString(3, reservation.receipt().toString());
            statement.setString(4, reservation.name());
            statement.setString(5, reservation.phone());
            statement.setDate(6, java.sql.Date.valueOf(reservation.arrival().toLocalDate()));
            statement.setTime(7, Time.valueOf(reservation.arrival().toLocalTime()));
            statement.setInt(8, reservation.guests());
            statement.setString(9, reservation.note());
            statement.executeUpdate();
            try (ResultSet key = statement.getGeneratedKeys()) {
                if (!key.next()) throw new SQLException("Reservation insert did not return an ID.");
                return key.getLong(1);
            }
        }
    }

    private static void insertHistory(Connection connection, long invoiceId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "INSERT dbo.LICH_SU_HOA_DON(hoa_don_id,nguoi_thuc_hien_id,trang_thai_cu,trang_thai_moi) " +
            "VALUES(?,NULL,NULL,N'Chờ xác nhận')")) {
            statement.setLong(1, invoiceId);
            statement.executeUpdate();
        }
    }

    private Reservation find(Connection connection, UUID receipt, boolean lock) throws SQLException {
        String sql = selectReservations(lock) + " WHERE h.ma_dat_ban=?";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, receipt.toString());
            try (ResultSet row = statement.executeQuery()) {
                return row.next() ? map(row) : null;
            }
        }
    }

    private static String selectReservations(boolean lock) {
        return "SELECT h.ma_dat_ban,b.so_ban,h.ngay_dat,h.gio_den,h.so_nguoi,h.ten_lien_he," +
            "h.sdt_lien_he,h.trang_thai,h.ghi_chu FROM dbo.HOA_DON h " +
            (lock ? "WITH (UPDLOCK,HOLDLOCK) " : "") + "JOIN dbo.BAN b ON b.id=h.ban_id";
    }

    private static Reservation map(ResultSet row) throws SQLException {
        UUID receipt = UUID.fromString(row.getString("ma_dat_ban"));
        LocalDate date = row.getDate("ngay_dat").toLocalDate();
        LocalDateTime arrival = date.atTime(row.getTime("gio_den").toLocalTime());
        String status=row.getString("trang_thai");
        return new Reservation(receipt, row.getString("so_ban"), arrival, row.getInt("so_nguoi"),
            row.getString("ten_lien_he"), row.getString("sdt_lien_he"),
            !status.equals("Chờ xác nhận") && !status.equals("Đã hủy"),
            status.equals("Đã hủy"), Objects.toString(row.getString("ghi_chu"),""));
    }

    private static boolean constantTimeEquals(String left,String right) {
        return java.security.MessageDigest.isEqual(
            left.getBytes(java.nio.charset.StandardCharsets.UTF_8),
            right.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private static void rollback(Connection connection, Throwable original) {
        try {
            connection.rollback();
        } catch (SQLException rollbackError) {
            original.addSuppressed(rollbackError);
        }
    }

    private static boolean isReceiptConflict(SQLException error) {
        for (SQLException current=error;current!=null;current=current.getNextException()) {
            if (current.getErrorCode()==1205 || current.getErrorCode()==2601 ||
                current.getErrorCode()==2627 || "40001".equals(current.getSQLState())) return true;
        }
        return false;
    }

    private static PersistenceException persistenceFailure(SQLException error) {
        return new PersistenceException("Không thể hoàn tất thao tác cơ sở dữ liệu.", error);
    }
}
