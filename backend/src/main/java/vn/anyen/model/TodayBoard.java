package vn.anyen.model;

import java.time.LocalDate;
import java.util.List;

public record TodayBoard(LocalDate date, int reservations, int pending, int busy, int guests,
                         List<TableSummary> tables) {
    public TodayBoard {
        tables = List.copyOf(tables);
    }

    public record TableSummary(String code, String zone, int capacity, String status,
                               int reservations, int guests) {}
}
