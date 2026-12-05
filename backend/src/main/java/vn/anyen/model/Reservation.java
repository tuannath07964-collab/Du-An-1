package vn.anyen.model;

import java.time.LocalDateTime;
import java.util.UUID;

public record Reservation(UUID receipt, String table, LocalDateTime arrival, int guests,
                          String name, String phone, boolean confirmed, boolean cancelled, String note) {
    public Reservation(UUID receipt, String table, LocalDateTime arrival, int guests,
                       String name, String phone, boolean confirmed) {
        this(receipt, table, arrival, guests, name, phone, confirmed, false, "");
    }

    public Reservation confirm() {
        return new Reservation(receipt, table, arrival, guests, name, phone, true, false, note);
    }

    public Reservation cancel() {
        return new Reservation(receipt, table, arrival, guests, name, phone, false, true, note);
    }
}

