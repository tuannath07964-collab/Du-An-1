package vn.anyen;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.flywaydb.core.Flyway;
import java.sql.SQLException;

public final class SqlServerDatabase implements AutoCloseable {
    private final HikariDataSource dataSource;

    private SqlServerDatabase(HikariDataSource dataSource) {
        this.dataSource = dataSource;
    }

    public static SqlServerDatabase connectFromEnvironment() {
        String url = required("ANYEN_DB_URL");
        String username = required("ANYEN_DB_USER");
        String password = required("ANYEN_DB_PASSWORD");

        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);
        config.setPoolName("anyen-sqlserver");
        config.setMaximumPoolSize(integerSetting("ANYEN_DB_POOL_MAX", 10));
        config.setMinimumIdle(integerSetting("ANYEN_DB_POOL_MIN", 2));
        config.setConnectionTimeout(5000);
        config.setValidationTimeout(3000);
        config.setInitializationFailTimeout(10000);
        HikariDataSource pool = new HikariDataSource(config);
        try {
            String migrationUser=System.getenv("ANYEN_MIGRATION_USER");
            String migrationPassword=System.getenv("ANYEN_MIGRATION_PASSWORD");
            boolean hasMigrationUser=migrationUser!=null && !migrationUser.isBlank();
            boolean hasMigrationPassword=migrationPassword!=null && !migrationPassword.isBlank();
            if (hasMigrationUser != hasMigrationPassword) {
                throw new IllegalStateException("ANYEN_MIGRATION_USER and ANYEN_MIGRATION_PASSWORD must be configured together.");
            }
            Flyway flyway=Flyway.configure()
                .dataSource(url,hasMigrationUser ? migrationUser : username,
                    hasMigrationPassword ? migrationPassword : password)
                .locations("classpath:db/migration")
                .validateMigrationNaming(true)
                .load();
            flyway.migrate();
            return new SqlServerDatabase(pool);
        } catch (RuntimeException error) {
            pool.close();
            throw error;
        }
    }

    public HikariDataSource dataSource() {
        return dataSource;
    }

    public boolean isHealthy() {
        try (var connection=dataSource.getConnection()) {
            return connection.isValid(2);
        } catch (SQLException error) {
            return false;
        }
    }

    @Override
    public void close() {
        dataSource.close();
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) throw new IllegalStateException(name + " is required.");
        return value;
    }

    private static int integerSetting(String name, int fallback) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) return fallback;
        try {
            int parsed = Integer.parseInt(value);
            if (parsed < 1 || parsed > 100) throw new IllegalArgumentException(name + " must be between 1 and 100.");
            return parsed;
        } catch (NumberFormatException error) {
            throw new IllegalArgumentException(name + " must be an integer.", error);
        }
    }
}
