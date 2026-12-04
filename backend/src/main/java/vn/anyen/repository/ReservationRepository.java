package vn.anyen.repository;

import vn.anyen.model.Reservation;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

public final class ReservationRepository implements ReservationStore {
    private final Map<UUID, Reservation> bookings = new LinkedHashMap<>();

    private final Map<String, NavigableMap<LocalDateTime, UUID>> arrivals = new HashMap<>();

    // Check and insert under the same lock. Intervals touching at their ends are allowed.
    public synchronized boolean reserve(Reservation proposed, Duration duration) {
        Reservation existing = bookings.get(proposed.receipt());
        if (existing != null) return existing.equals(proposed);
        var schedule = arrivals.computeIfAbsent(proposed.table(), ignored -> new TreeMap<>());
        var arrival = proposed.arrival();
        var previous = schedule.floorKey(arrival);
        var next = schedule.ceilingKey(arrival);
        if ((previous != null && arrival.isBefore(previous.plus(duration))) ||
            (next != null && next.isBefore(arrival.plus(duration)))) return false;
        schedule.put(arrival, proposed.receipt());
        bookings.put(proposed.receipt(), proposed);
        return true;
    }

    public synchronized Map<String, String> occupied(LocalDateTime slot, Duration duration) {
        var result = new HashMap<String, String>();
        arrivals.forEach((table, schedule) -> {
            var overlaps = schedule.subMap(slot.minus(duration), false, slot.plus(duration), false);
            if (!overlaps.isEmpty()) {
                boolean confirmed = overlaps.values().stream().map(bookings::get).anyMatch(Reservation::confirmed);
                result.put(table, confirmed ? "confirmed" : "pending");
            }
        });
        return result;
    }

    public synchronized List<Reservation> list() { return List.copyOf(bookings.values()); }
    public synchronized Reservation find(UUID receipt) { return bookings.get(receipt); }
    public synchronized Reservation confirm(UUID receipt) {
        return bookings.computeIfPresent(receipt, (key, row) -> row.confirm());
    }
}

