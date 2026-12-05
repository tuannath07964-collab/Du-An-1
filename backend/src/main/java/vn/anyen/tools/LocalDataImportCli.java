package vn.anyen.tools;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.Console;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.time.*;
import java.util.*;

public final class LocalDataImportCli {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int MAX_BACKUP_BYTES = 20 * 1024 * 1024;
    private static final List<String> TABLES = List.of(
        "VAI_TRO", "TAI_KHOAN", "NHAN_VIEN", "KHACH_HANG", "KHU_VUC", "BAN",
        "DANH_MUC", "MON_AN", "HOA_DON", "CHI_TIET_HOA_DON", "LICH_SU_HOA_DON"
    );
    private LocalDataImportCli() {}

    public static void main(String[] args) {
        try {
            run(args);
        } catch (Exception error) {
            System.err.println("Import thất bại: " + Objects.toString(error.getMessage(), error.getClass().getSimpleName()));
            System.exit(1);
        }
    }

    private static void run(String[] args) throws Exception {
        if (args.length == 1 && (args[0].equals("--help") || args[0].equals("-h"))) {
            System.out.println("Usage: LocalDataImportCli <backup.json> --dry-run|--commit");
            System.out.println("Set ANYEN_IMPORT_PASSPHRASE or enter it at the console; never pass it as an argument.");
            return;
        }
        if (args.length != 2 || !(args[1].equals("--dry-run") || args[1].equals("--commit")))
            throw new IllegalArgumentException("Cú pháp: LocalDataImportCli <backup.json> --dry-run|--commit");
        Path file = Path.of(args[0]);
        long fileSize = Files.size(file);
        if (fileSize < 1 || fileSize > MAX_BACKUP_BYTES * 2L)
            throw new IllegalArgumentException("Tệp sao lưu rỗng hoặc vượt quá giới hạn kích thước.");
        char[] passphrase = passphrase();
        JsonNode snapshot;
        try {
            snapshot = decrypt(JSON.readTree(Files.readAllBytes(file)), passphrase);
        } finally {
            Arrays.fill(passphrase, '\0');
        }
        Map<String, Integer> sourceCounts = validateSnapshot(snapshot);
        try (Connection connection = openConnection()) {
            Map<String, Integer> targetCounts = targetCounts(connection);
            List<String> conflicts = databaseConflicts(connection, snapshot);
            Map<String, Object> report = new LinkedHashMap<>();
            report.put("mode", args[1].substring(2));
            report.put("sourceCounts", sourceCounts);
            report.put("targetCounts", targetCounts);
            report.put("conflicts", conflicts);
            report.put("ready", conflicts.isEmpty());
            if (args[1].equals("--dry-run")) {
                System.out.println(JSON.writerWithDefaultPrettyPrinter().writeValueAsString(report));
                if (!conflicts.isEmpty()) throw new IllegalStateException("Dry-run phát hiện xung đột; không có dữ liệu nào được ghi.");
                return;
            }
            if (!conflicts.isEmpty()) throw new IllegalStateException("Preflight phát hiện xung đột; transaction chưa bắt đầu.");
            Map<String, Integer> countsAfter = importTransaction(connection, snapshot);
            report.put("committed", true);
            report.put("targetCountsAfter", countsAfter);
            System.out.println(JSON.writerWithDefaultPrettyPrinter().writeValueAsString(report));
        }
    }

    private static char[] passphrase() {
        String env = System.getenv("ANYEN_IMPORT_PASSPHRASE");
        if (env != null && !env.isEmpty()) return env.toCharArray();
        Console console = System.console();
        if (console == null) throw new IllegalStateException("Đặt ANYEN_IMPORT_PASSPHRASE hoặc chạy trong terminal tương tác.");
        char[] value = console.readPassword("Mật khẩu bản sao lưu: ");
        if (value == null || value.length == 0) throw new IllegalArgumentException("Mật khẩu giải mã không được để trống.");
        return value;
    }

    private static JsonNode decrypt(JsonNode envelope, char[] passphrase) throws Exception {
        if (!"anyen-local-data-backup".equals(text(envelope, "format")) ||
            integer(envelope.path("version")) != 1 ||
            !"PBKDF2".equals(text(envelope.path("kdf"), "name")) ||
            !"SHA-256".equals(text(envelope.path("kdf"), "hash")) ||
            !"AES-256-GCM".equals(text(envelope.path("cipher"), "name")))
            throw new IllegalArgumentException("Định dạng bản sao lưu không được hỗ trợ.");
        int iterations = integer(envelope.path("kdf").path("iterations"));
        byte[] salt = Base64.getDecoder().decode(text(envelope.path("kdf"), "salt"));
        byte[] iv = Base64.getDecoder().decode(text(envelope.path("cipher"), "iv"));
        byte[] ciphertext = Base64.getDecoder().decode(text(envelope, "ciphertext"));
        if (iterations < 210_000 || iterations > 1_000_000 ||
            salt.length != 16 || iv.length != 12 || ciphertext.length > MAX_BACKUP_BYTES + 16)
            throw new IllegalArgumentException("Tham số hoặc kích thước mã hóa không hợp lệ.");
        PBEKeySpec spec = new PBEKeySpec(passphrase, salt, iterations, 256);
        byte[] key;
        try {
            key = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } finally {
            spec.clearPassword();
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            byte[] plaintext = cipher.doFinal(ciphertext);
            if (plaintext.length > MAX_BACKUP_BYTES) throw new IllegalArgumentException("Snapshot vượt quá 20 MB.");
            return JSON.readTree(plaintext);
        } catch (Exception error) {
            throw new IllegalArgumentException("Không thể giải mã: sai mật khẩu hoặc tệp đã bị hỏng.");
        } finally {
            Arrays.fill(key, (byte) 0);
        }
    }

    private static Map<String, Integer> validateSnapshot(JsonNode snapshot) {
        if (snapshot == null || !snapshot.isObject()) throw new IllegalArgumentException("Snapshot phải là JSON object.");
        Map<String, Set<Long>> ids = new HashMap<>();
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (String table : TABLES) {
            JsonNode rows = snapshot.get(table);
            if (rows == null || !rows.isArray()) throw new IllegalArgumentException(table + " thiếu hoặc không phải mảng.");
            counts.put(table, rows.size());
            Set<Long> tableIds = new HashSet<>();
            for (JsonNode row : rows) {
                long id = longValue(row.path("id"));
                if (!row.isObject() || id < 1 || !tableIds.add(id))
                    throw new IllegalArgumentException(table + " có bản ghi không hợp lệ hoặc ID trùng: " + id);
            }
            ids.put(table, tableIds);
        }
        int walletCount = 0;
        for (JsonNode customer : snapshot.path("KHACH_HANG")) {
            JsonNode wallet = customer.path("vouchers");
            if (wallet.isArray()) walletCount += wallet.size();
        }
        counts.put("VI_VOUCHER", walletCount);
        checkForeignKeys(snapshot, ids);
        checkUnique(snapshot);
        checkWallets(snapshot);
        for (JsonNode account : snapshot.path("TAI_KHOAN")) {
            String hash = text(account, "mat_khau_ma_hoa");
            if (!hash.matches("(?i)pbkdf2-sha256\\$600000\\$[a-f0-9]{32}\\$[a-f0-9]{64}") ||
                account.path("is_seed").asBoolean(false))
                throw new IllegalArgumentException("Snapshot có tài khoản mẫu hoặc hash mật khẩu không tương thích; hãy xử lý trước khi import.");
        }
        return counts;
    }

    private static void checkWallets(JsonNode snapshot) {
        Set<String> walletIds = new HashSet<>();
        Set<String> voucherCodes = Set.of("ANYEN10", "LINHLONG50K", "VIP15");
        for (JsonNode customer : snapshot.path("KHACH_HANG")) {
            JsonNode wallets = customer.path("vouchers");
            if (wallets.isMissingNode()) continue;
            if (!wallets.isArray()) throw new IllegalArgumentException("KHACH_HANG.vouchers phải là mảng.");
            for (JsonNode wallet : wallets) {
                String normalizedId = uuidText(text(wallet, "id"));
                if (!walletIds.add(normalizedId)) throw new IllegalArgumentException("ID voucher trong ví bị trùng.");
                if (!voucherCodes.contains(text(wallet, "code")) ||
                    !wallet.path("used").isBoolean() ||
                    longValue(wallet.path("account")) != longValue(customer.path("tai_khoan_id")) ||
                    longValue(customer.path("tai_khoan_id")) < 1)
                    throw new IllegalArgumentException("Dữ liệu ví voucher không thể ánh xạ an toàn sang SQL.");
            }
        }
        for (JsonNode invoice : snapshot.path("HOA_DON")) {
            JsonNode walletId = invoice.get("voucher_id");
            if (walletId != null && !walletId.isNull() && !walletId.asText().isBlank() &&
                !walletIds.contains(uuidText(walletId.asText())))
                throw new IllegalArgumentException("HOA_DON.voucher_id không khớp voucher trong ví khách hàng.");
        }
    }

    private static void checkUnique(JsonNode snapshot) {
        checkUniqueValues(snapshot.path("VAI_TRO"), "ten_vai_tro", "VAI_TRO.ten_vai_tro");
        checkUniqueValues(snapshot.path("TAI_KHOAN"), "email", "TAI_KHOAN.email");
        checkUniqueValues(snapshot.path("NHAN_VIEN"), "tai_khoan_id", "NHAN_VIEN.tai_khoan_id");
        checkUniqueValues(snapshot.path("KHACH_HANG"), "tai_khoan_id", "KHACH_HANG.tai_khoan_id", true);
        checkUniqueValues(snapshot.path("KHU_VUC"), "ten_khu_vuc", "KHU_VUC.ten_khu_vuc");
        checkUniqueValues(snapshot.path("BAN"), "so_ban", "BAN.so_ban");
        checkUniqueValues(snapshot.path("DANH_MUC"), "ten_danh_muc", "DANH_MUC.ten_danh_muc");
        checkUniqueValues(snapshot.path("HOA_DON"), "ma_dat_ban", "HOA_DON.ma_dat_ban");
        checkUniqueValues(snapshot.path("HOA_DON"), "ma_cu", "HOA_DON.ma_cu", true);
        checkCompositeUnique(snapshot.path("MON_AN"), "danh_muc_id", "ten_mon", "MON_AN.danh_muc_id+ten_mon");
        checkCompositeUnique(snapshot.path("CHI_TIET_HOA_DON"), "hoa_don_id", "mon_an_id",
            "CHI_TIET_HOA_DON.hoa_don_id+mon_an_id");
    }

    private static void checkUniqueValues(JsonNode rows, String field, String label) {
        checkUniqueValues(rows, field, label, false);
    }

    private static void checkUniqueValues(JsonNode rows, String field, String label, boolean nullable) {
        Set<String> seen = new HashSet<>();
        for (JsonNode row : rows) {
            JsonNode value = row.get(field);
            if (value == null || value.isNull() || value.asText().isBlank()) {
                if (nullable) continue;
                throw new IllegalArgumentException(label + " không được để trống.");
            }
            String normalized = value.asText().strip().toLowerCase(Locale.ROOT);
            if (!seen.add(normalized)) throw new IllegalArgumentException(label + " bị trùng: " + value.asText());
        }
    }

    private static void checkCompositeUnique(JsonNode rows, String first, String second, String label) {
        Set<String> seen = new HashSet<>();
        for (JsonNode row : rows) {
            String key = row.path(first).asText() + "\u0000" + row.path(second).asText().strip().toLowerCase(Locale.ROOT);
            if (!seen.add(key)) throw new IllegalArgumentException(label + " bị trùng.");
        }
    }

    private static void checkForeignKeys(JsonNode snapshot, Map<String, Set<Long>> ids) {
        String[][] keys = {
            {"TAI_KHOAN","vai_tro_id","VAI_TRO","false"},
            {"NHAN_VIEN","tai_khoan_id","TAI_KHOAN","false"},
            {"KHACH_HANG","tai_khoan_id","TAI_KHOAN","true"},
            {"BAN","khu_vuc_id","KHU_VUC","false"},
            {"MON_AN","danh_muc_id","DANH_MUC","false"},
            {"HOA_DON","khach_hang_id","KHACH_HANG","false"},
            {"HOA_DON","nhan_vien_id","NHAN_VIEN","true"},
            {"HOA_DON","ban_id","BAN","false"},
            {"CHI_TIET_HOA_DON","hoa_don_id","HOA_DON","false"},
            {"CHI_TIET_HOA_DON","mon_an_id","MON_AN","false"},
            {"LICH_SU_HOA_DON","hoa_don_id","HOA_DON","false"},
            {"LICH_SU_HOA_DON","nguoi_thuc_hien_id","TAI_KHOAN","true"}
        };
        for (String[] key : keys) for (JsonNode row : snapshot.path(key[0])) {
            JsonNode value = row.get(key[1]);
            if (value == null || value.isNull() || value.asText().isBlank()) {
                if (Boolean.parseBoolean(key[3])) continue;
                throw new IllegalArgumentException(key[0] + "." + key[1] + " không được để trống.");
            }
            if (!ids.get(key[2]).contains(longValue(value)))
                throw new IllegalArgumentException(key[0] + "." + key[1] + " tham chiếu ID không tồn tại.");
        }
    }

    private static Map<String, Integer> targetCounts(Connection connection) throws SQLException {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (String table : TABLES) {
            try (Statement statement = connection.createStatement();
                 ResultSet rows = statement.executeQuery("SELECT COUNT_BIG(*) FROM dbo." + table)) {
                rows.next();
                counts.put(table, Math.toIntExact(rows.getLong(1)));
            }
        }
        try (Statement statement = connection.createStatement();
             ResultSet rows = statement.executeQuery("SELECT COUNT_BIG(*) FROM dbo.VI_VOUCHER")) {
            rows.next();
            counts.put("VI_VOUCHER", Math.toIntExact(rows.getLong(1)));
        }
        return counts;
    }

    private static List<String> databaseConflicts(Connection connection, JsonNode snapshot) throws SQLException {
        List<String> conflicts = new ArrayList<>();
        for (JsonNode customer : snapshot.path("KHACH_HANG")) {
            for (JsonNode voucher : customer.path("vouchers")) {
                String id = uuidText(text(voucher, "id"));
                try (PreparedStatement query = connection.prepareStatement("SELECT 1 FROM dbo.VI_VOUCHER WHERE id=?")) {
                    query.setString(1, id);
                    try (ResultSet found = query.executeQuery()) {
                        if (found.next()) conflicts.add("VI_VOUCHER.id=" + id);
                    }
                }
            }
        }
        for (String[] unique : List.of(new String[]{"TAI_KHOAN", "email"},
            new String[]{"HOA_DON", "ma_dat_ban"}, new String[]{"HOA_DON", "ma_cu"}))
            conflicts.addAll(databaseUniqueConflicts(connection, snapshot, unique[0], unique[1]));
        for (JsonNode table : snapshot.path("BAN")) {
            long existing = findId(connection, "dbo.BAN", "so_ban", table.path("so_ban").asText());
            if (existing < 0) continue;
            try (PreparedStatement query = connection.prepareStatement("SELECT suc_chua FROM dbo.BAN WHERE id=?")) {
                query.setLong(1, existing);
                try (ResultSet row = query.executeQuery()) {
                    if (row.next() && row.getInt(1) != table.path("suc_chua").asInt())
                        conflicts.add("BAN.so_ban=" + table.path("so_ban").asText() + " (sức chứa khác)");
                }
            }
        }
        for (JsonNode customer : snapshot.path("KHACH_HANG")) {
            for (JsonNode wallet : customer.path("vouchers")) {
                try (PreparedStatement query = connection.prepareStatement("SELECT 1 FROM dbo.VOUCHER WHERE ma=?")) {
                    query.setString(1, text(wallet, "code"));
                    try (ResultSet row = query.executeQuery()) {
                        if (!row.next()) conflicts.add("VOUCHER.ma=" + text(wallet, "code") + " (không tồn tại)");
                    }
                }
            }
        }
        return conflicts;
    }

    private static List<String> databaseUniqueConflicts(Connection connection, JsonNode snapshot,
                                                        String table, String column)
        throws SQLException {
        List<String> conflicts = new ArrayList<>();
        String sql = "SELECT 1 FROM dbo." + table + " WHERE " + column + "=?";
        try (PreparedStatement query = connection.prepareStatement(sql)) {
            for (JsonNode row : snapshot.path(table)) {
                JsonNode value = row.get(column);
                if (value == null || value.isNull() || value.asText().isBlank()) continue;
                query.setString(1, value.asText());
                try (ResultSet found = query.executeQuery()) {
                    if (found.next()) conflicts.add(table + "." + column + "=" + value.asText());
                }
            }
        }
        return conflicts;
    }

    private static Map<String, Integer> importTransaction(Connection connection, JsonNode snapshot) throws SQLException {
        ImportMappings mappings = new ImportMappings();
        connection.setAutoCommit(false);
        try {
            importUniqueRows(connection, snapshot, "VAI_TRO", "ten_vai_tro", mappings);
            importRows(connection, snapshot, "TAI_KHOAN", mappings);
            importRows(connection, snapshot, "NHAN_VIEN", mappings);
            importRows(connection, snapshot, "KHACH_HANG", mappings);
            importUniqueRows(connection, snapshot, "KHU_VUC", "ten_khu_vuc", mappings);
            importTables(connection, snapshot, mappings);
            importUniqueRows(connection, snapshot, "DANH_MUC", "ten_danh_muc", mappings);
            importDishes(connection, snapshot, mappings);
            insertWallets(connection, snapshot, mappings);
            importRows(connection, snapshot, "HOA_DON", mappings);
            importRows(connection, snapshot, "CHI_TIET_HOA_DON", mappings);
            importRows(connection, snapshot, "LICH_SU_HOA_DON", mappings);
            Map<String, Integer> countsAfter = targetCounts(connection);
            connection.commit();
            return countsAfter;
        } catch (SQLException | RuntimeException error) {
            try {
                connection.rollback();
            } catch (SQLException rollbackError) {
                error.addSuppressed(rollbackError);
            }
            throw error;
        }
    }

    private static void importRows(Connection connection, JsonNode snapshot, String table,
                                   ImportMappings mappings) throws SQLException {
        for (JsonNode row : snapshot.path(table)) {
            long targetId = insertEntity(connection, table, row, mappings);
            mappings.put(table, longValue(row.path("id")), targetId);
        }
    }

    private static void importUniqueRows(Connection connection, JsonNode snapshot, String table,
                                         String uniqueColumn, ImportMappings mappings) throws SQLException {
        for (JsonNode row : snapshot.path(table)) {
            long sourceId = longValue(row.path("id"));
            String value = row.path(uniqueColumn).asText();
            long existingId = findId(connection, "dbo." + table, uniqueColumn, value);
            long targetId = existingId >= 0 ? existingId : insertEntity(connection, table, row, mappings);
            mappings.put(table, sourceId, targetId);
        }
    }

    private static void importTables(Connection connection, JsonNode snapshot, ImportMappings mappings)
        throws SQLException {
        for (JsonNode row : snapshot.path("BAN")) {
            long sourceId = longValue(row.path("id"));
            long existingId = findId(connection, "dbo.BAN", "so_ban", row.path("so_ban").asText());
            long targetId = existingId >= 0 ? existingId : insertEntity(connection, "BAN", row, mappings);
            mappings.put("BAN", sourceId, targetId);
        }
    }

    private static void importDishes(Connection connection, JsonNode snapshot, ImportMappings mappings)
        throws SQLException {
        for (JsonNode row : snapshot.path("MON_AN")) {
            long sourceId = longValue(row.path("id"));
            long categoryId = mappings.get("DANH_MUC", longValue(row.path("danh_muc_id")));
            long existingId;
            try (PreparedStatement query = connection.prepareStatement(
                "SELECT id FROM dbo.MON_AN WHERE danh_muc_id=? AND ten_mon=?")) {
                query.setLong(1, categoryId);
                query.setString(2, row.path("ten_mon").asText());
                try (ResultSet found = query.executeQuery()) {
                    existingId = found.next() ? found.getLong(1) : -1;
                }
            }
            long targetId = existingId >= 0 ? existingId : insertEntity(connection, "MON_AN", row, mappings);
            mappings.put("MON_AN", sourceId, targetId);
        }
    }

    private static void insertWallets(Connection connection, JsonNode snapshot, ImportMappings mappings)
        throws SQLException {
        for (JsonNode customer : snapshot.path("KHACH_HANG")) {
            for (JsonNode wallet : customer.path("vouchers")) {
                String voucherId;
                try (PreparedStatement query = connection.prepareStatement("SELECT id FROM dbo.VOUCHER WHERE ma=?")) {
                    query.setString(1, text(wallet, "code"));
                    try (ResultSet row = query.executeQuery()) {
                        if (!row.next()) throw new SQLException("Voucher code is missing from dbo.VOUCHER: " + text(wallet, "code"));
                        voucherId = row.getString(1);
                    }
                }
                try (PreparedStatement insert = connection.prepareStatement(
                    "INSERT dbo.VI_VOUCHER(id,khach_hang_id,voucher_id,da_su_dung) VALUES(?,?,?,?)")) {
                    insert.setString(1, uuidText(text(wallet, "id")));
                    insert.setLong(2, mappings.get("KHACH_HANG", longValue(customer.path("id"))));
                    insert.setString(3, voucherId);
                    insert.setBoolean(4, wallet.path("used").asBoolean(false));
                    insert.executeUpdate();
                }
            }
        }
    }

    private static long insertEntity(Connection connection, String table, JsonNode row,
                                     ImportMappings mappings) throws SQLException {
        List<String> columns = new ArrayList<>();
        List<Object> values = new ArrayList<>();
        Iterator<Map.Entry<String, JsonNode>> fields = row.fields();
        while (fields.hasNext()) {
            Map.Entry<String, JsonNode> field = fields.next();
            String column = field.getKey();
            if (column.equals("id") || column.equals("is_seed") || column.equals("vouchers") ||
                column.equals("thanh_tien") || column.equals("voucher_id") ||
                column.equals("voucher_vi_id") || column.equals("mat_khau_ma_hoa")) continue;
            columns.add(column);
            values.add(sqlValue(column, field.getValue(), table, mappings));
        }
        if (table.equals("TAI_KHOAN") && row.has("mat_khau_ma_hoa")) {
            columns.add("mat_khau_hash");
            values.add(normalizePasswordHash(row.path("mat_khau_ma_hoa").asText()));
        }
        if (table.equals("HOA_DON") && row.has("voucher_id")) {
            columns.add("voucher_vi_id");
            JsonNode voucherId = row.get("voucher_id");
            values.add(voucherId == null || voucherId.isNull() || voucherId.asText().isBlank()
                ? null : uuidText(voucherId.asText()));
        }
        if (columns.isEmpty()) throw new SQLException("No columns to import into dbo." + table);
        StringJoiner names = new StringJoiner(",");
        StringJoiner placeholders = new StringJoiner(",");
        for (String column : columns) {
            if (!column.matches("[a-z_]+")) throw new SQLException("Unsupported backup column: " + column);
            names.add(column);
            placeholders.add("?");
        }
        String sql = "INSERT dbo." + table + "(" + names + ") VALUES(" + placeholders + ")";
        try (PreparedStatement insert = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            for (int index = 0; index < values.size(); index++) insert.setObject(index + 1, values.get(index));
            insert.executeUpdate();
            try (ResultSet key = insert.getGeneratedKeys()) {
                if (!key.next()) throw new SQLException("Insert did not return generated ID for dbo." + table);
                return key.getLong(1);
            }
        }
    }

    private static Object sqlValue(String column, JsonNode value, String entityTable, ImportMappings mappings) {
        if (value == null || value.isNull()) return null;
        String referencedTable = switch (entityTable + "." + column) {
            case "TAI_KHOAN.vai_tro_id" -> "VAI_TRO";
            case "NHAN_VIEN.tai_khoan_id", "KHACH_HANG.tai_khoan_id",
                 "LICH_SU_HOA_DON.nguoi_thuc_hien_id" -> "TAI_KHOAN";
            case "BAN.khu_vuc_id" -> "KHU_VUC";
            case "MON_AN.danh_muc_id" -> "DANH_MUC";
            case "HOA_DON.khach_hang_id" -> "KHACH_HANG";
            case "HOA_DON.nhan_vien_id" -> "NHAN_VIEN";
            case "HOA_DON.ban_id" -> "BAN";
            case "CHI_TIET_HOA_DON.hoa_don_id", "LICH_SU_HOA_DON.hoa_don_id" -> "HOA_DON";
            case "CHI_TIET_HOA_DON.mon_an_id" -> "MON_AN";
            default -> null;
        };
        if (referencedTable != null)
            return mappings.get(referencedTable, longValue(value));
        if (column.equals("ngay_dat") || column.equals("ngay_vao_lam"))
            return java.sql.Date.valueOf(value.asText());
        if (column.equals("gio_den")) {
            String time = value.asText();
            if (time.matches("\\d{2}:\\d{2}")) time += ":00";
            return Time.valueOf(time);
        }
        if (column.startsWith("ngay_") || column.equals("thoi_gian") || column.equals("lan_dang_nhap_cuoi")) {
            String text = value.asText();
            try {
                return Timestamp.from(Instant.parse(text));
            } catch (DateTimeException ignored) {
                try {
                    return Timestamp.from(OffsetDateTime.parse(text).toInstant());
                } catch (DateTimeException ignoredOffset) {
                    return Timestamp.valueOf(LocalDateTime.parse(text.replace(' ', 'T')));
                }
            }
        }
        if (value.isBoolean()) return value.asBoolean();
        if (value.isNumber()) return value.isIntegralNumber() ? value.longValue() : value.decimalValue();
        return value.asText();
    }

    private static long findId(Connection connection, String table, String column, String value)
        throws SQLException {
        try (PreparedStatement query = connection.prepareStatement(
            "SELECT id FROM " + table + " WHERE " + column + "=?")) {
            query.setString(1, value);
            try (ResultSet row = query.executeQuery()) {
                return row.next() ? row.getLong(1) : -1;
            }
        }
    }

    private static final class ImportMappings {
        private final Map<String, Map<Long, Long>> ids = new HashMap<>();
        long get(String table, long sourceId) {
            Long targetId = ids.getOrDefault(table, Map.of()).get(sourceId);
            if (targetId == null) throw new IllegalArgumentException("Không ánh xạ được " + table + " ID " + sourceId);
            return targetId;
        }
        void put(String table, long sourceId, long targetId) {
            ids.computeIfAbsent(table, ignored -> new HashMap<>()).put(sourceId, targetId);
        }
    }

    private static Connection openConnection() throws Exception {
        String url = required("ANYEN_DB_URL");
        String user = required("ANYEN_DB_USER");
        String password = required("ANYEN_DB_PASSWORD");
        Class.forName("com.microsoft.sqlserver.jdbc.SQLServerDriver");
        return DriverManager.getConnection(url, user, password);
    }

    private static String uuidText(String value) {
        String normalized = value.replace("-", "");
        if (!normalized.matches("(?i)[a-f0-9]{32}")) throw new IllegalArgumentException("Mã ví voucher không hợp lệ.");
        return UUID.fromString(normalized.substring(0, 8) + "-" + normalized.substring(8, 12) + "-" +
            normalized.substring(12, 16) + "-" + normalized.substring(16, 20) + "-" + normalized.substring(20)).toString();
    }

    private static String normalizePasswordHash(String value) {
        String[] parts = value.split("\\$", -1);
        if (parts.length != 4 || !parts[0].equals("pbkdf2-sha256") ||
            !parts[1].equals("600000") || !parts[2].matches("(?i)[a-f0-9]{32}") ||
            !parts[3].matches("(?i)[a-f0-9]{64}"))
            throw new IllegalArgumentException("Hash mật khẩu không tương thích với backend SQL.");
        byte[] salt = HexFormat.of().parseHex(parts[2]);
        byte[] hash = HexFormat.of().parseHex(parts[3]);
        return "pbkdf2-sha256$600000$" + Base64.getEncoder().encodeToString(salt) +
            "$" + Base64.getEncoder().encodeToString(hash);
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) throw new IllegalStateException(name + " is required.");
        return value;
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node == null ? null : node.get(field);
        return value == null || value.isNull() ? "" : value.asText();
    }

    private static int integer(JsonNode node) {
        return node != null && node.canConvertToInt() ? node.asInt() : -1;
    }

    private static long longValue(JsonNode node) {
        if (node == null || !node.canConvertToLong()) return -1;
        return node.asLong();
    }
}
