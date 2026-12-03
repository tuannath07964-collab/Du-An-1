package vn.anyen.service;

import vn.anyen.model.*;
import vn.anyen.repository.ReservationRepository;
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
    private final ReservationRepository repository;
    public ReservationService(ReservationRepository repository) { this.repository = repository; }

    public LocalDateTime arrival(Map<String,String> fields) {
        try {
            String time = fields.getOrDefault("time","");
            if (!time.matches("[0-9]{2}:[0-9]{2}(?::[0-9]{2})?")) throw new IllegalArgumentException("Giờ đến không hợp lệ.");
            return LocalDateTime.of(LocalDate.parse(fields.getOrDefault("date","")), LocalTime.parse(time));
        } catch (DateTimeParseException e) { throw new IllegalArgumentException("Ngày hoặc giờ không hợp lệ."); }
    }

    public Reservation reserve(Map<String,String> fields) {
        var slot = arrival(fields);
        if (slot.isBefore(LocalDateTime.now(ZONE).withSecond(0).withNano(0)))
            throw new IllegalArgumentException("Hãy chọn giờ đến trong tương lai.");
        var table = TABLES.stream().filter(t -> t.code().equals(fields.get("table"))).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Bàn không hợp lệ."));
        int guests;
        try { guests = Integer.parseInt(fields.getOrDefault("guests","")); }
        catch (NumberFormatException e) { throw new IllegalArgumentException("Số khách phải là số nguyên."); }
        if (guests < 1 || guests > table.capacity()) throw new IllegalArgumentException("Số khách vượt sức chứa hoặc chưa hợp lệ.");
        String name = fields.getOrDefault("name","").strip();
        String phone = fields.getOrDefault("phone","").replaceAll("[\\s()\\-.]","").replaceFirst("^\\+?84","0");
        if (name.isBlank() || name.length()>100 || (!phone.matches("0[0-9]{9}") || phone.equals("0000000000")))
            throw new IllegalArgumentException("Kiểm tra họ tên và số điện thoại 10 chữ số.");
        var row = new Reservation(UUID.randomUUID(),table.code(),slot,guests,name,phone,false);
        if (!repository.reserve(row,STAY)) throw new IllegalStateException("Bàn vừa có người giữ trong khung giờ này. Hãy chọn bàn khác.");
        return row;
    }

    public List<Map<String,Object>> availability(LocalDateTime slot) {
        var occupied = new HashMap<String,String>();
        var end = slot.plus(STAY);
        for (var row : repository.list()) {
            if (row.arrival().isBefore(end) && slot.isBefore(row.arrival().plus(STAY))) {
                if (row.confirmed()) occupied.put(row.table(), "confirmed");
                else occupied.putIfAbsent(row.table(), "pending");
            }
        }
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

