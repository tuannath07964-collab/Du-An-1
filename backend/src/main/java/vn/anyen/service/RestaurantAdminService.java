package vn.anyen.service;

import vn.anyen.repository.RestaurantRepository;
import vn.anyen.security.PasswordHasher;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

public final class RestaurantAdminService {
    private final RestaurantRepository repository;

    public RestaurantAdminService(RestaurantRepository repository) {
        this.repository = Objects.requireNonNull(repository);
    }

    public Map<String, Object> menu() {
        return repository.menu();
    }

    public List<Map<String, Object>> tables() {
        return repository.tables();
    }

    public List<Map<String, Object>> orders() {
        return repository.orders();
    }

    public Map<String, Object> order(long orderId) {
        requirePositive(orderId, "Mã hóa đơn không hợp lệ.");
        return repository.order(orderId);
    }

    public Map<String, Object> dashboard() {
        return repository.dashboard();
    }

    public List<Map<String, Object>> customers() {
        return repository.customers();
    }

    public List<Map<String, Object>> vouchers() {
        return repository.vouchers();
    }

    public List<Map<String, Object>> employees() {
        return repository.employees();
    }

    public Map<String, Object> addOrderItem(long orderId, int dishId, int quantity) {
        validateItem(orderId, dishId, quantity);
        return repository.addOrderItem(orderId, dishId, quantity);
    }

    public Map<String, Object> setOrderItemQuantity(long orderId, int dishId, int quantity) {
        validateItem(orderId, dishId, quantity);
        return repository.setOrderItemQuantity(orderId, dishId, quantity);
    }

    public Map<String, Object> removeOrderItem(long orderId, int dishId) {
        requirePositive(orderId, "Mã hóa đơn không hợp lệ.");
        requirePositive(dishId, "Mã món ăn không hợp lệ.");
        return repository.removeOrderItem(orderId, dishId);
    }

    public Map<String, Object> transitionOrder(long orderId, String status, int actorAccountId) {
        requirePositive(orderId, "Mã hóa đơn không hợp lệ.");
        if (status == null || status.isBlank()) throw new IllegalArgumentException("Trạng thái hóa đơn không được để trống.");
        return repository.transitionOrder(orderId, status.strip(), actorAccountId);
    }

    public Map<String, Object> applyVoucher(long orderId, String walletVoucherId) {
        requirePositive(orderId, "Mã hóa đơn không hợp lệ.");
        return repository.applyVoucher(orderId, walletVoucherId == null ? null : walletVoucherId.strip());
    }

    public Map<String, Object> payOrder(long orderId, String paymentMethod, int actorAccountId) {
        requirePositive(orderId, "Mã hóa đơn không hợp lệ.");
        if (paymentMethod == null || paymentMethod.isBlank()) throw new IllegalArgumentException("Cần chọn phương thức thanh toán.");
        return repository.payOrder(orderId, paymentMethod.strip(), actorAccountId);
    }

    public Map<String, Object> exchangeVoucher(int customerId, String voucherCode) {
        requirePositive(customerId, "Mã khách hàng không hợp lệ.");
        if (voucherCode == null || voucherCode.isBlank()) throw new IllegalArgumentException("Cần chọn voucher để đổi.");
        return repository.exchangeVoucher(customerId, voucherCode.strip().toUpperCase(Locale.ROOT));
    }

    public Map<String, Object> createEmployee(Map<String, String> input) {
        Map<String, String> fields = employeeFields(input, false);
        char[] password = input.getOrDefault("password", "").toCharArray();
        validatePassword(password, true);
        String passwordHash;
        try {
            passwordHash = PasswordHasher.hash(password);
        } finally {
            Arrays.fill(password, '\0');
        }
        return repository.createEmployee(fields, passwordHash);
    }

    public Map<String, Object> updateEmployee(int employeeId, Map<String, String> input) {
        requirePositive(employeeId, "Mã nhân viên không hợp lệ.");
        Map<String, String> fields = employeeFields(input, true);
        String passwordHash = null;
        char[] password = input.getOrDefault("password", "").toCharArray();
        if (password.length > 0) {
            validatePassword(password, true);
            try {
                passwordHash = PasswordHasher.hash(password);
            } finally {
                Arrays.fill(password, '\0');
            }
        }
        return repository.updateEmployee(employeeId, fields, passwordHash);
    }

    private static Map<String, String> employeeFields(Map<String, String> input, boolean update) {
        Map<String, String> fields = new LinkedHashMap<>();
        String name = clean(input.get("name"));
        String phone = clean(input.get("phone"));
        String jobTitle = clean(input.get("jobTitle"));
        String role = clean(input.get("role"));
        if (name.length() < 2 || name.length() > 150)
            throw new IllegalArgumentException("Họ tên nhân viên phải từ 2 đến 150 ký tự.");
        if (phone.length() > 20 || (!phone.isEmpty() && !phone.matches("[0-9+().\\- ]{7,20}")))
            throw new IllegalArgumentException("Số điện thoại nhân viên không hợp lệ.");
        if (jobTitle.length() > 150) throw new IllegalArgumentException("Chức vụ vượt quá 150 ký tự.");
        if (!role.equals("Quản lý") && !role.equals("Nhân viên"))
            throw new IllegalArgumentException("Vai trò nhân viên không hợp lệ.");
        fields.put("name", name);
        fields.put("phone", phone);
        fields.put("jobTitle", jobTitle);
        fields.put("role", role);
        if (update) {
            String active = input.get("active");
            if (!"true".equalsIgnoreCase(active) && !"false".equalsIgnoreCase(active))
                throw new IllegalArgumentException("Trạng thái hoạt động không hợp lệ.");
            fields.put("active", active);
        } else {
            String email = clean(input.get("email")).toLowerCase(Locale.ROOT);
            if (email.length() > 254 || !email.matches("[^@\\s]+@[^@\\s]+"))
                throw new IllegalArgumentException("Email nhân viên không hợp lệ.");
            fields.put("email", email);
        }
        return fields;
    }

    private static void validatePassword(char[] password, boolean required) {
        if (password == null || password.length == 0) {
            if (required) throw new IllegalArgumentException("Mật khẩu phải có từ 12 đến 128 ký tự.");
            return;
        }
        if (password.length < 12 || password.length > 128)
            throw new IllegalArgumentException("Mật khẩu phải có từ 12 đến 128 ký tự.");
    }

    private static void validateItem(long orderId, int dishId, int quantity) {
        requirePositive(orderId, "Mã hóa đơn không hợp lệ.");
        requirePositive(dishId, "Mã món ăn không hợp lệ.");
        if (quantity < 1 || quantity > 1000)
            throw new IllegalArgumentException("Số lượng món phải là số nguyên từ 1 đến 1000.");
    }

    private static void requirePositive(long value, String message) {
        if (value < 1) throw new IllegalArgumentException(message);
    }

    private static String clean(String value) {
        return value == null ? "" : value.strip();
    }
}
