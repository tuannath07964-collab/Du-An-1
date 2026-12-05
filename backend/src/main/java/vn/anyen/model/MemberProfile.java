package vn.anyen.model;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record MemberProfile(int id, String name, String email, int points,
                            List<Voucher> vouchers) {
    public MemberProfile {
        vouchers = List.copyOf(vouchers);
    }

    public record Voucher(String code, String description, String type, BigDecimal value,
                          BigDecimal minimumOrder, int pointsCost, boolean used,
                          boolean active, OffsetDateTime receivedAt) {
        public boolean available() {
            return !used && active;
        }
    }
}
