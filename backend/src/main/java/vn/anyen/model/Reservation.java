package vn.anyen.model;

import java.time.LocalDateTime;
import java.util.UUID;

public record Reservation(UUID receipt, String table, LocalDateTime arrival, int guests,
                          String name, String phone, boolean confirmed) {
    public Reservation confirm() {
        return new Reservation(receipt, table, arrival, guests, name, phone, true);
    }
}

