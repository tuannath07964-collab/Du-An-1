package vn.anyen.repository;

import vn.anyen.model.MemberAccount;
import vn.anyen.model.MemberProfile;
import javax.sql.DataSource;
import java.sql.*;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public final class SqlServerMemberRepository implements MemberRepository {
    private final DataSource dataSource;

    public SqlServerMemberRepository(DataSource dataSource) {
        this.dataSource = Objects.requireNonNull(dataSource);
    }

    @Override
    public MemberAccount findByEmail(String email) {
        String sql = "SELECT a.id,a.email,a.mat_khau_hash,a.dang_hoat_dong," +
            "CASE WHEN r.ten_vai_tro=N'Khách hàng' AND c.id IS NOT NULL THEN 1 ELSE 0 END AS customer_role " +
            "FROM dbo.TAI_KHOAN a JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
            "LEFT JOIN dbo.KHACH_HANG c ON c.tai_khoan_id=a.id WHERE a.email=?";
        try (Connection connection=dataSource.getConnection();
             PreparedStatement statement=connection.prepareStatement(sql)) {
            statement.setString(1,email);
            try (ResultSet row=statement.executeQuery()) {
                if (!row.next()) return null;
                return new MemberAccount(row.getInt("id"),row.getString("email"),
                    row.getString("mat_khau_hash"),row.getBoolean("dang_hoat_dong"),
                    row.getBoolean("customer_role"));
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public MemberProfile register(String email, String name, String phone, String passwordHash,
                                  String sessionHash, String ip, String userAgent) {
        try (Connection connection=dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try {
                int roleId;
                try (PreparedStatement role=connection.prepareStatement(
                    "SELECT id FROM dbo.VAI_TRO WHERE ten_vai_tro=N'Khách hàng'");
                     ResultSet row=role.executeQuery()) {
                    if (!row.next()) throw new SQLException("Required customer role is missing.");
                    roleId=row.getInt(1);
                }
                int accountId;
                try (PreparedStatement account=connection.prepareStatement(
                    "INSERT dbo.TAI_KHOAN(vai_tro_id,email,mat_khau_hash) VALUES(?,?,?)",
                    Statement.RETURN_GENERATED_KEYS)) {
                    account.setInt(1,roleId);
                    account.setString(2,email);
                    account.setString(3,passwordHash);
                    account.executeUpdate();
                    try (ResultSet key=account.getGeneratedKeys()) {
                        if (!key.next()) throw new SQLException("Member account insert did not return an ID.");
                        accountId=key.getInt(1);
                    }
                }
                try (PreparedStatement customer=connection.prepareStatement(
                    "INSERT dbo.KHACH_HANG(tai_khoan_id,ho_ten,so_dien_thoai,diem_tich_luy) VALUES(?,?,?,50)")) {
                    customer.setInt(1,accountId);
                    customer.setString(2,name);
                    customer.setString(3,phone);
                    customer.executeUpdate();
                }
                insertSession(connection,accountId,sessionHash,ip,userAgent);
                MemberProfile profile=profile(connection,accountId);
                connection.commit();
                return profile;
            } catch (SQLException | RuntimeException error) {
                rollback(connection,error);
                if (error instanceof SQLException sqlError && isUniqueViolation(sqlError))
                    throw new DuplicateMemberEmailException();
                throw error;
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public boolean createSession(int accountId, String sessionHash, String ip, String userAgent) {
        String sql="INSERT dbo.PHIEN_DANG_NHAP(id,tai_khoan_id,refresh_hash,thoi_gian_het_han,dia_chi_ip,user_agent) " +
            "SELECT ?,a.id,?,DATEADD(HOUR,8,SYSUTCDATETIME()),?,? FROM dbo.TAI_KHOAN a " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
            "JOIN dbo.KHACH_HANG c ON c.tai_khoan_id=a.id " +
            "WHERE a.id=? AND a.dang_hoat_dong=1 AND r.ten_vai_tro=N'Khách hàng'";
        try (Connection connection=dataSource.getConnection();
             PreparedStatement statement=connection.prepareStatement(sql)) {
            bindSession(statement,sessionHash,ip,userAgent);
            statement.setInt(5,accountId);
            return statement.executeUpdate()==1;
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public MemberProfile findBySession(String sessionHash) {
        String sql="SELECT a.id FROM dbo.PHIEN_DANG_NHAP s " +
            "JOIN dbo.TAI_KHOAN a ON a.id=s.tai_khoan_id " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
            "JOIN dbo.KHACH_HANG c ON c.tai_khoan_id=a.id " +
            "WHERE s.refresh_hash=? AND s.da_thu_hoi=0 AND s.thoi_gian_het_han>SYSUTCDATETIME() " +
            "AND a.dang_hoat_dong=1 AND r.ten_vai_tro=N'Khách hàng'";
        try (Connection connection=dataSource.getConnection();
             PreparedStatement statement=connection.prepareStatement(sql)) {
            statement.setString(1,sessionHash);
            int accountId;
            try (ResultSet row=statement.executeQuery()) {
                if (!row.next()) return null;
                accountId=row.getInt(1);
            }
            return profile(connection,accountId);
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    @Override
    public void revokeSession(String sessionHash) {
        try (Connection connection=dataSource.getConnection();
             PreparedStatement statement=connection.prepareStatement(
                 "UPDATE s SET da_thu_hoi=1 FROM dbo.PHIEN_DANG_NHAP s " +
                 "JOIN dbo.TAI_KHOAN a ON a.id=s.tai_khoan_id " +
                 "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
                 "WHERE s.refresh_hash=? AND s.da_thu_hoi=0 AND r.ten_vai_tro=N'Khách hàng'")) {
            statement.setString(1,sessionHash);
            statement.executeUpdate();
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    private static MemberProfile profile(Connection connection,int accountId) throws SQLException {
        int customerId;
        String email;
        String name;
        int points;
        try (PreparedStatement statement=connection.prepareStatement(
            "SELECT c.id,a.email,c.ho_ten,c.diem_tich_luy FROM dbo.TAI_KHOAN a " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
            "JOIN dbo.KHACH_HANG c ON c.tai_khoan_id=a.id " +
            "WHERE a.id=? AND a.dang_hoat_dong=1 AND r.ten_vai_tro=N'Khách hàng'")) {
            statement.setInt(1,accountId);
            try (ResultSet row=statement.executeQuery()) {
                if (!row.next()) throw new SQLException("Member profile is unavailable.");
                customerId=row.getInt("id");
                email=row.getString("email");
                name=row.getString("ho_ten");
                points=row.getInt("diem_tich_luy");
            }
        }
        List<MemberProfile.Voucher> vouchers=new ArrayList<>();
        String wallet="SELECT v.ma,v.mo_ta,v.loai,v.gia_tri,v.don_toi_thieu,v.diem_doi," +
            "w.da_su_dung,v.con_hieu_luc,w.ngay_nhan FROM dbo.VI_VOUCHER w " +
            "JOIN dbo.VOUCHER v ON v.id=w.voucher_id WHERE w.khach_hang_id=? ORDER BY w.ngay_nhan DESC";
        try (PreparedStatement statement=connection.prepareStatement(wallet)) {
            statement.setInt(1,customerId);
            try (ResultSet row=statement.executeQuery()) {
                while (row.next()) {
                    LocalDateTime received=row.getObject("ngay_nhan",LocalDateTime.class);
                    OffsetDateTime receivedAt=received.atOffset(java.time.ZoneOffset.UTC);
                    vouchers.add(new MemberProfile.Voucher(row.getString("ma"),row.getString("mo_ta"),
                        row.getString("loai"),row.getBigDecimal("gia_tri"),row.getBigDecimal("don_toi_thieu"),
                        row.getInt("diem_doi"),row.getBoolean("da_su_dung"),
                        row.getBoolean("con_hieu_luc"),receivedAt));
                }
            }
        }
        return new MemberProfile(customerId,name,email,points,vouchers);
    }

    private static void insertSession(Connection connection,int accountId,String sessionHash,
                                      String ip,String userAgent) throws SQLException {
        String sql="INSERT dbo.PHIEN_DANG_NHAP(id,tai_khoan_id,refresh_hash,thoi_gian_het_han,dia_chi_ip,user_agent) " +
            "VALUES(?,?,?,DATEADD(HOUR,8,SYSUTCDATETIME()),?,?)";
        try (PreparedStatement statement=connection.prepareStatement(sql)) {
            statement.setString(1,UUID.randomUUID().toString());
            statement.setInt(2,accountId);
            statement.setString(3,sessionHash);
            statement.setString(4,ip==null||ip.length()>45?null:ip);
            statement.setString(5,userAgent==null||userAgent.length()>500?null:userAgent);
            statement.executeUpdate();
        }
    }

    private static void bindSession(PreparedStatement statement,String sessionHash,String ip,
                                    String userAgent) throws SQLException {
        statement.setString(1,UUID.randomUUID().toString());
        statement.setString(2,sessionHash);
        statement.setString(3,ip==null||ip.length()>45?null:ip);
        statement.setString(4,userAgent==null||userAgent.length()>500?null:userAgent);
    }

    private static boolean isUniqueViolation(SQLException error) {
        for (SQLException current=error;current!=null;current=current.getNextException()) {
            if (current.getErrorCode()==2601 || current.getErrorCode()==2627) return true;
        }
        return false;
    }

    private static void rollback(Connection connection,Throwable error) {
        try {
            connection.rollback();
        } catch (SQLException rollbackError) {
            error.addSuppressed(rollbackError);
        }
    }

    private static PersistenceException persistenceFailure(SQLException error) {
        return new PersistenceException("Không thể hoàn tất thao tác tài khoản hội viên.",error);
    }
}
