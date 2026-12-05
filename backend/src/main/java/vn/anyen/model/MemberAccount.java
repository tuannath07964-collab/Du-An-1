package vn.anyen.model;

public record MemberAccount(int accountId, String email, String passwordHash,
                            boolean active, boolean customerRole) {}
