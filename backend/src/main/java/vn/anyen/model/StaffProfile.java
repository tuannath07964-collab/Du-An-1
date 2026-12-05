package vn.anyen.model;

public record StaffProfile(
    int accountId,
    int employeeId,
    String email,
    String name,
    String role,
    String jobTitle,
    String phone,
    boolean active
) {}
