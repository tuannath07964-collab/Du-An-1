package vn.anyen.repository;

import vn.anyen.model.Reservation;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface ReservationStore {
    boolean reserve(Reservation proposed, Duration duration);
    Map<String, String> occupied(LocalDateTime slot, Duration duration);
    List<Reservation> list();
    Reservation find(UUID receipt);
    Reservation confirm(UUID receipt);
}
