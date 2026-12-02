package vn.anyen.repository;

import vn.anyen.model.Reservation;
import java.time.Duration;
import java.util.*;

public final class ReservationRepository {
    private final Map<UUID, Reservation> bookings = new LinkedHashMap<>();

    // Check and insert under the same lock. Intervals touching at their ends are allowed.
    public synchronized boolean reserve(Reservation proposed, Duration duration) {
        boolean occupied = bookings.values().stream().anyMatch(existing ->
            existing.table().equals(proposed.table()) &&
            existing.arrival().isBefore(proposed.arrival().plus(duration)) &&
            proposed.arrival().isBefore(existing.arrival().plus(duration)));
        if (occupied) return false;
        bookings.put(proposed.receipt(), proposed);
        return true;
    }

    public synchronized List<Reservation> list() { return List.copyOf(bookings.values()); }
    public synchronized Reservation find(UUID receipt) { return bookings.get(receipt); }
    public synchronized Reservation confirm(UUID receipt) {
        return bookings.computeIfPresent(receipt, (key, row) -> row.confirm());
    }
}

