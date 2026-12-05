package vn.anyen.service;

import vn.anyen.model.*;
import vn.anyen.repository.ReservationStore;
import vn.anyen.model.TodayBoard;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

public final class ReservationService {
    public static final Duration STAY = Duration.ofMinutes(120);
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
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
        List<DiningTable> tables = repository.tables();
        if (guests < 1 || tables.stream().noneMatch(t -> t.capacity() >= guests)) throw new IllegalArgumentException("Số khách vượt sức chứa hoặc chưa hợp lệ.");
        String name = fields.getOrDefault("name","").strip();
        String phone = normalizePhone(fields.getOrDefault("phone",""));
        if (name.isBlank() || name.length()>100 || !phone.matches("0[0-9]{9}") || phone.equals("0000000000"))
            throw new IllegalArgumentException("Kiểm tra họ tên và số điện thoại 10 chữ số.");
        String requested = fields.getOrDefault("table", "").strip();
        String note = fields.getOrDefault("note", "").strip();
        if (note.length() > 1000) throw new IllegalArgumentException("Ghi chú không được vượt quá 1000 ký tự.");
        Reservation replay = repository.find(receipt);
        if (replay != null) {
            if (replay.arrival().equals(slot) && replay.guests() == guests &&
                replay.name().equals(name) && replay.phone().equals(phone) &&
                replay.note().equals(note) &&
                (requested.isEmpty() || replay.table().equals(requested))) return replay;
            throw new IllegalStateException("Idempotency key was already used for a different reservation.");
        }
        var candidates = tables.stream().filter(t -> requested.isEmpty() || t.code().equals(requested))
            .sorted(Comparator.comparingInt(DiningTable::capacity)).toList();
        if (candidates.isEmpty()) throw new IllegalArgumentException("Bàn không hợp lệ.");
        if (candidates.stream().noneMatch(t -> t.capacity() >= guests))
            throw new IllegalArgumentException("Số khách vượt sức chứa.");
        for (var table : candidates) {
            if (table.capacity() < guests) continue;
            var row = new Reservation(receipt, table.code(), slot, guests, name, phone, false, false, note);
            if (repository.reserve(row, STAY)) return row;
        }
        throw new IllegalStateException("Không còn bàn phù hợp trong khung giờ đã chọn.");
    }

    public List<Map<String,Object>> availability(LocalDateTime slot, Integer guests) {
        var occupied = repository.occupied(slot, STAY);
        return repository.tables().stream().<Map<String,Object>>map(t -> {
            String status = occupied.getOrDefault(t.code(), "free");
            var result=new LinkedHashMap<String,Object>();
            result.put("code",t.code());
            result.put("capacity",t.capacity());
            result.put("zone",t.zone());
            result.put("zoneId",t.zoneId());
            result.put("status",status);
            if (guests!=null) result.put("suitableForGuests",t.capacity()>=guests);
            return result;
        }).toList();
    }
    public TodayBoard todayBoard(LocalDate date) { return repository.todayBoard(date); }
    public List<Reservation> list() { return repository.list(); }
    public Reservation lookup(UUID id, String phone) {
        String normalized = normalizePhone(phone);
        if (!normalized.matches("0[0-9]{9}") || normalized.equals("0000000000")) return null;
        Reservation row = repository.find(id);
        if (row == null || !MessageDigest.isEqual(row.phone().getBytes(StandardCharsets.UTF_8),
            normalized.getBytes(StandardCharsets.UTF_8))) return null;
        return row;
    }
    public Reservation cancel(UUID id, String phone) {
        String normalized = normalizePhone(phone);
        if (!normalized.matches("0[0-9]{9}") || normalized.equals("0000000000")) return null;
        return repository.cancel(id, normalized);
    }
    public Reservation confirm(UUID id) {
        var row = repository.find(id);
        if (row == null || row.confirmed() || row.cancelled()) return row;
        if (row.arrival().isBefore(LocalDateTime.now(ZONE).withSecond(0).withNano(0)))
            throw new IllegalStateException("Giờ đến đã qua, không thể xác nhận phiếu.");
        return repository.confirm(id);
    }

    private static String normalizePhone(String phone) {
        return phone.replaceAll("(?U)[\\s().-]", "").replaceFirst("^\\+?84", "0");
    }
}

