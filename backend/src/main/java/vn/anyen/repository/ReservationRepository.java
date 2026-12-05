package vn.anyen.repository;

import vn.anyen.model.Reservation;
import vn.anyen.model.DiningTable;
import vn.anyen.model.TodayBoard;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

public final class ReservationRepository implements ReservationStore {
    private static final List<DiningTable> TABLES = List.of(
        new DiningTable("B01","Sảnh Thủy Mộc",4,1), new DiningTable("B02","Sảnh Thủy Mộc",2,1),
        new DiningTable("B03","Sảnh Thủy Mộc",4,1), new DiningTable("B04","Sảnh Thủy Mộc",6,1),
        new DiningTable("VIP01","VIP Linh Long",8,2), new DiningTable("VIP02","VIP Linh Long",10,2),
        new DiningTable("VIP03","VIP Linh Long",6,2), new DiningTable("HT01","Hiên Trăng",2,3),
        new DiningTable("HT02","Hiên Trăng",4,3), new DiningTable("HT03","Hiên Trăng",6,3));
    private final Map<UUID, Reservation> bookings = new LinkedHashMap<>();

    private final Map<String, NavigableMap<LocalDateTime, UUID>> arrivals = new HashMap<>();

    @Override
    public List<DiningTable> tables() { return TABLES; }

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

    @Override
    public synchronized TodayBoard todayBoard(LocalDate date) {
        int reservationCount=0;
        int pendingCount=0;
        int guestCount=0;
        var summaries=new ArrayList<TodayBoard.TableSummary>();
        for (DiningTable table : TABLES) {
            List<Reservation> rows=bookings.values().stream()
                .filter(row -> row.arrival().toLocalDate().equals(date) &&
                    row.table().equals(table.code()) && !row.cancelled()).toList();
            int guests=rows.stream().mapToInt(Reservation::guests).sum();
            boolean confirmed=rows.stream().anyMatch(Reservation::confirmed);
            String status=confirmed ? "confirmed" : rows.isEmpty() ? "free" : "pending";
            summaries.add(new TodayBoard.TableSummary(table.code(),table.zone(),table.capacity(),
                status,rows.size(),guests));
            reservationCount+=rows.size();
            pendingCount+=(int)rows.stream().filter(row -> !row.confirmed()).count();
            guestCount+=guests;
        }
        int busy=(int)summaries.stream().filter(row -> row.status().equals("confirmed")).count();
        return new TodayBoard(date,reservationCount,pendingCount,busy,guestCount,summaries);
    }

    public synchronized Reservation find(UUID receipt) { return bookings.get(receipt); }
    public synchronized Reservation confirm(UUID receipt) {
        return bookings.computeIfPresent(receipt, (key, row) ->
            row.confirmed() || row.cancelled() ? row : row.confirm());
    }

    @Override
    public synchronized Reservation cancel(UUID receipt, String normalizedPhone) {
        Reservation row = bookings.get(receipt);
        if (row == null || !row.phone().equals(normalizedPhone)) return null;
        if (row.cancelled()) return row;
        if (row.confirmed()) throw new IllegalStateException("Chỉ có thể hủy đơn đang chờ xác nhận.");
        Reservation cancelled = row.cancel();
        bookings.put(receipt, cancelled);
        NavigableMap<LocalDateTime, UUID> schedule = arrivals.get(row.table());
        if (schedule != null) {
            schedule.remove(row.arrival());
            if (schedule.isEmpty()) arrivals.remove(row.table());
        }
        return cancelled;
    }
}

