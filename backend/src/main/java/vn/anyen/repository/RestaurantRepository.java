package vn.anyen.repository;

import java.util.List;
import java.util.Map;

public interface RestaurantRepository {
    Map<String, Object> menu();
    List<Map<String, Object>> tables();
    List<Map<String, Object>> orders();
    Map<String, Object> order(long orderId);
    Map<String, Object> dashboard();
    List<Map<String, Object>> customers();
    List<Map<String, Object>> vouchers();
    List<Map<String, Object>> employees();
    Map<String, Object> addOrderItem(long orderId, int dishId, int quantity);
    Map<String, Object> setOrderItemQuantity(long orderId, int dishId, int quantity);
    Map<String, Object> removeOrderItem(long orderId, int dishId);
    Map<String, Object> transitionOrder(long orderId, String status, int actorAccountId);
    Map<String, Object> applyVoucher(long orderId, String walletVoucherId);
    Map<String, Object> payOrder(long orderId, String paymentMethod, int actorAccountId);
    Map<String, Object> exchangeVoucher(int customerId, String voucherCode);
    Map<String, Object> createEmployee(Map<String, String> fields, String passwordHash);
    Map<String, Object> updateEmployee(int employeeId, Map<String, String> fields, String passwordHash);
}
