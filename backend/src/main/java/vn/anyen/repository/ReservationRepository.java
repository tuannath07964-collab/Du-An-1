package vn.anyen.repository;

import vn.anyen.model.Reservation;
import java.time.Duration;
import java.util.*;

public final class ReservationRepository {
    private final Map<UUID, Reservation> bookings = new LinkedHashMap<>();

    private final Map<String, NavigableSet<java.time.LocalDateTime>> arrivals = new HashMap<>();

    // Check and insert under the same lock. Intervals touching at their ends are allowed.
    public synchronized boolean reserve(Reservation proposed, Duration duration) {
        var schedule = arrivals.computeIfAbsent(proposed.table(), ignored -> new TreeSet<>());
        var arrival = proposed.arrival();
        var previous = schedule.floor(arrival);
        var next = schedule.ceiling(arrival);
        if ((previous != null && arrival.isBefore(previous.plus(duration))) ||
            (next != null && next.isBefore(arrival.plus(duration)))) return false;
        schedule.add(arrival);
        bookings.put(proposed.receipt(), proposed);
        return true;
    }

    public synchronized List<Reservation> list() { return List.copyOf(bookings.values()); }
    public synchronized Reservation find(UUID receipt) { return bookings.get(receipt); }
    public synchronized Reservation confirm(UUID receipt) {
        return bookings.computeIfPresent(receipt, (key, row) -> row.confirm());
    }
}

