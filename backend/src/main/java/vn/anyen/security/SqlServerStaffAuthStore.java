package vn.anyen.security;

import vn.anyen.model.StaffProfile;
import vn.anyen.repository.PersistenceException;
import javax.sql.DataSource;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.*;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Objects;
import java.util.UUID;

public final class SqlServerStaffAuthStore {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String DUMMY_HASH = PasswordHasher.hash("unavailable-account".toCharArray());
    private final DataSource dataSource;

    public SqlServerStaffAuthStore(DataSource dataSource) {
        this.dataSource = Objects.requireNonNull(dataSource);
    }

    public String login(String email, char[] password, String ip, String userAgent) {
        String normalizedEmail = email == null ? "" : email.strip().toLowerCase(java.util.Locale.ROOT);
        if (normalizedEmail.length() > 254 || !normalizedEmail.matches("[^@\\s]+@[^@\\s]+")) return null;

        try (Connection connection = dataSource.getConnection()) {
            int accountId;
            String encodedPassword;
            try (PreparedStatement statement = connection.prepareStatement(
                 "SELECT a.id,a.mat_khau_hash FROM dbo.TAI_KHOAN a " +
                 "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
                 "WHERE a.email=? AND a.dang_hoat_dong=1 AND r.ten_vai_tro IN (N'Quản lý',N'Nhân viên')")) {
                statement.setString(1, normalizedEmail);
                try (ResultSet row = statement.executeQuery()) {
                    if (!row.next()) {
                        PasswordHasher.verify(password,DUMMY_HASH);
                        return null;
                    }
                    accountId = row.getInt("id");
                    encodedPassword = row.getString("mat_khau_hash");
                }
            }
            if (!PasswordHasher.verify(password, encodedPassword)) return null;
            String token = newSessionToken();
            insertSession(connection, accountId, token, ip, userAgent);
            return token;
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    public boolean isAuthorized(String token) {
        String sql = "SELECT 1 FROM dbo.PHIEN_DANG_NHAP s " +
            "JOIN dbo.TAI_KHOAN a ON a.id=s.tai_khoan_id " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
            "WHERE s.refresh_hash=? AND s.da_thu_hoi=0 AND s.thoi_gian_het_han>SYSUTCDATETIME() " +
            "AND a.dang_hoat_dong=1 AND r.ten_vai_tro IN (N'Quản lý',N'Nhân viên')";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, tokenHash(token));
            try (ResultSet row = statement.executeQuery()) {
                return row.next();
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    public StaffProfile current(String token) {
        String sql = "SELECT a.id,n.id AS employee_id,a.email,n.ho_ten,r.ten_vai_tro," +
            "n.chuc_vu,n.so_dien_thoai,a.dang_hoat_dong " +
            "FROM dbo.PHIEN_DANG_NHAP s " +
            "JOIN dbo.TAI_KHOAN a ON a.id=s.tai_khoan_id " +
            "JOIN dbo.VAI_TRO r ON r.id=a.vai_tro_id " +
            "JOIN dbo.NHAN_VIEN n ON n.tai_khoan_id=a.id " +
            "WHERE s.refresh_hash=? AND s.da_thu_hoi=0 AND s.thoi_gian_het_han>SYSUTCDATETIME() " +
            "AND a.dang_hoat_dong=1 AND r.ten_vai_tro IN (N'Quản lý',N'Nhân viên')";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, tokenHash(token));
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) return null;
                return new StaffProfile(row.getInt("id"), row.getInt("employee_id"),
                    row.getString("email"), row.getString("ho_ten"), row.getString("ten_vai_tro"),
                    row.getString("chuc_vu"), row.getString("so_dien_thoai"),
                    row.getBoolean("dang_hoat_dong"));
            }
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    public void logout(String token) {
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(
                 "UPDATE dbo.PHIEN_DANG_NHAP SET da_thu_hoi=1 WHERE refresh_hash=? AND da_thu_hoi=0")) {
            statement.setString(1, tokenHash(token));
            statement.executeUpdate();
        } catch (SQLException error) {
            throw persistenceFailure(error);
        }
    }

    private void insertSession(Connection connection, int accountId, String token,
                               String ip, String userAgent) throws SQLException {
        String sql = "INSERT dbo.PHIEN_DANG_NHAP(id,tai_khoan_id,refresh_hash,thoi_gian_het_han,dia_chi_ip,user_agent) " +
            "VALUES(?,?,?,DATEADD(HOUR,8,SYSUTCDATETIME()),?,?)";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, UUID.randomUUID().toString());
            statement.setInt(2, accountId);
            statement.setString(3, tokenHash(token));
            statement.setString(4, ip == null || ip.length() > 45 ? null : ip);
            statement.setString(5, userAgent == null || userAgent.length() > 500 ? null : userAgent);
            statement.executeUpdate();
        }
    }

    private static String newSessionToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String tokenHash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is unavailable.", error);
        }
    }

    private static PersistenceException persistenceFailure(SQLException error) {
        return new PersistenceException("Không thể hoàn tất thao tác xác thực.", error);
    }
}
