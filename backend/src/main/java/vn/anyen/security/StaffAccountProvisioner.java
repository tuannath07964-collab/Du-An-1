package vn.anyen.security;

import vn.anyen.SqlServerDatabase;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

public final class StaffAccountProvisioner {
    private StaffAccountProvisioner() {}

    public static void main(String[] args) {
        String email = required("ANYEN_STAFF_EMAIL").strip().toLowerCase(java.util.Locale.ROOT);
        String displayName = required("ANYEN_STAFF_NAME").strip();
        char[] password = required("ANYEN_STAFF_PASSWORD").toCharArray();
        String role = System.getenv().getOrDefault("ANYEN_STAFF_ROLE", "Quản lý").strip();
        if (!email.matches("[^@\\s]+@[^@\\s]+") || email.length() > 254) {
            throw new IllegalArgumentException("ANYEN_STAFF_EMAIL must be a valid email address.");
        }
        if (displayName.isEmpty() || displayName.length() > 150) {
            throw new IllegalArgumentException("ANYEN_STAFF_NAME must be between 1 and 150 characters.");
        }
        if (password.length < 12 || password.length > 1024) {
            throw new IllegalArgumentException("ANYEN_STAFF_PASSWORD must contain 12 to 1024 characters.");
        }
        if (!role.equals("Quản lý") && !role.equals("Nhân viên")) {
            throw new IllegalArgumentException("ANYEN_STAFF_ROLE must be Quản lý or Nhân viên.");
        }

        String passwordHash;
        try {
            passwordHash = PasswordHasher.hash(password);
        } finally {
            java.util.Arrays.fill(password, '\0');
        }
        try (SqlServerDatabase database = SqlServerDatabase.connectFromEnvironment();
             Connection connection = database.dataSource().getConnection()) {
            connection.setAutoCommit(false);
            try {
                int roleId = roleId(connection, role);
                int accountId = insertAccount(connection, roleId, email, passwordHash);
                insertEmployee(connection, accountId, displayName, role);
                connection.commit();
                System.out.println("Provisioned staff account " + email + " with role " + role + ".");
            } catch (SQLException | RuntimeException error) {
                try {
                    connection.rollback();
                } catch (SQLException rollbackError) {
                    error.addSuppressed(rollbackError);
                }
                throw error;
            }
        } catch (SQLException error) {
            throw new IllegalStateException("Could not provision staff account.", error);
        }
    }

    private static int roleId(Connection connection, String role) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "SELECT id FROM dbo.VAI_TRO WHERE ten_vai_tro=?")) {
            statement.setString(1, role);
            try (ResultSet row = statement.executeQuery()) {
                if (!row.next()) throw new SQLException("Required staff role is missing from VAI_TRO.");
                return row.getInt(1);
            }
        }
    }

    private static int insertAccount(Connection connection, int roleId, String email,
                                     String passwordHash) throws SQLException {
        String sql = "INSERT dbo.TAI_KHOAN(vai_tro_id,email,mat_khau_hash) VALUES(?,?,?)";
        try (PreparedStatement statement = connection.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS)) {
            statement.setInt(1, roleId);
            statement.setString(2, email);
            statement.setString(3, passwordHash);
            statement.executeUpdate();
            try (ResultSet row = statement.getGeneratedKeys()) {
                if (!row.next()) throw new SQLException("Staff account insert did not return an ID.");
                return row.getInt(1);
            }
        }
    }

    private static void insertEmployee(Connection connection, int accountId, String name,
                                       String role) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
            "INSERT dbo.NHAN_VIEN(tai_khoan_id,ho_ten,chuc_vu) VALUES(?,?,?)")) {
            statement.setInt(1, accountId);
            statement.setString(2, name);
            statement.setString(3, role);
            statement.executeUpdate();
        }
    }

    private static String required(String key) {
        String value = System.getenv(key);
        if (value == null || value.isBlank()) throw new IllegalStateException(key + " is required.");
        return value;
    }
}
