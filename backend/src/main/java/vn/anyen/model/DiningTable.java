package vn.anyen.model;

public record DiningTable(String code, String zone, int capacity, int zoneId) {
    public DiningTable(String code, String zone, int capacity) {
        this(code,zone,capacity,0);
    }
}

