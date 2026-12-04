package vn.anyen.service;

import vn.anyen.model.*;
import vn.anyen.repository.ReservationStore;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.*;

public final class ReservationService {
    public static final Duration STAY = Duration.ofMinutes(120);
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final List<DiningTable> TABLES = List.of(
        new DiningTable("B01","Sảnh Thủy Mộc",4), new DiningTable("B02","Sảnh Thủy Mộc",2),
        new DiningTable("B03","Sảnh Thủy Mộc",4), new DiningTable("B04","Sảnh Thủy Mộc",6),
        new DiningTable("VIP01","VIP Linh Long",8), new DiningTable("VIP02","VIP Linh Long",10),
        new DiningTable("VIP03","VIP Linh Long",6), new DiningTable("HT01","Hiên Trăng",2),
        new DiningTable("HT02","Hiên Trăng",4), new DiningTable("HT03","Hiên Trăng",6));
    private final ReservationStore repository;
    public ReservationService(ReservationStore repository) { this.repository = repository; }

    public LocalDateTime arrival(Map<String,String> fields) {
        try {
            String time = fields.getOrDefault("time","");
            if (!time.matches("[0-9]{2}:[0-9]{2}(?::[0-9]{2})?")) throw new IllegalArgumentException("Giờ đến không hợp lệ.");
            return LocalDateTime.of(LocalDate.parse(fields.getOrDefault("date","")), LocalTime.parse(time));
        } catch (DateTimeParseException e) { throw new IllegalArgumentException("Ngày hoặc giờ không hợp lệ."); }
    }

    public Reservation reserve(Map<String,String> fields) {
        return reserve(fields, UUID.randomUUID());
    }

    public Reservation reserve(Map<String,String> fields, UUID receipt) {
        var slot = arrival(fields);
        if (slot.isBefore(LocalDateTime.now(ZONE).withSecond(0).withNano(0)))
            throw new IllegalArgumentException("Hãy chọn giờ đến trong tương lai.");
        int guests;
        try { guests = Integer.parseInt(fields.getOrDefault("guests","")); }
        catch (NumberFormatException e) { throw new IllegalArgumentException("Số khách phải là số nguyên."); }
        if (guests < 1 || TABLES.stream().noneMatch(t -> t.capacity() >= guests)) throw new IllegalArgumentException("Số khách vượt sức chứa hoặc chưa hợp lệ.");
        String name = fields.getOrDefault("name","").strip();
        String phone = fields.getOrDefault("phone","").replaceAll("(?U)[\\s().-]","").replaceFirst("^\\+?84","0");
        if (name.isBlank() || name.length()>100 || !phone.matches("0[0-9]{9}") || phone.equals("0000000000"))
            throw new IllegalArgumentException("Kiểm tra họ tên và số điện thoại 10 chữ số.");
        String requested = fields.getOrDefault("table", "").strip();
        Reservation replay = repository.find(receipt);
        if (replay != null) {
            if (replay.arrival().equals(slot) && replay.guests() == guests &&
                replay.name().equals(name) && replay.phone().equals(phone) &&
                (requested.isEmpty() || replay.table().equals(requested))) return replay;
            throw new IllegalStateException("Idempotency key was already used for a different reservation.");
        }
        var candidates = TABLES.stream().filter(t -> requested.isEmpty() || t.code().equals(requested))
            .sorted(Comparator.comparingInt(DiningTable::capacity)).toList();
        if (candidates.isEmpty()) throw new IllegalArgumentException("Bàn không hợp lệ.");
        if (candidates.stream().noneMatch(t -> t.capacity() >= guests))
            throw new IllegalArgumentException("Số khách vượt sức chứa.");
        for (var table : candidates) {
            if (table.capacity() < guests) continue;
            var row = new Reservation(receipt, table.code(), slot, guests, name, phone, false);
            if (repository.reserve(row, STAY)) return row;
        }
        throw new IllegalStateException("Không còn bàn phù hợp trong khung giờ đã chọn.");
    }

    public List<Map<String,Object>> availability(LocalDateTime slot) {
        var occupied = repository.occupied(slot, STAY);
        return TABLES.stream().map(t -> {
            String status = occupied.getOrDefault(t.code(), "free");
            return Map.<String,Object>of("code",t.code(),"capacity",t.capacity(),"zone",t.zone(),"status",status);
        }).toList();
    }
    public List<Reservation> list() { return repository.list(); }
    public Reservation receipt(UUID id) { return repository.find(id); }
    public Reservation confirm(UUID id) {
        var row = repository.find(id);
        if (row == null || row.confirmed()) return row;
        if (row.arrival().isBefore(LocalDateTime.now(ZONE).withSecond(0).withNano(0)))
            throw new IllegalStateException("Giờ đến đã qua, không thể xác nhận phiếu.");
        return repository.confirm(id);
    }
}

