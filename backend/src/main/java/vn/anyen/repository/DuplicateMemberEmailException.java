package vn.anyen.repository;

public final class DuplicateMemberEmailException extends RuntimeException {
    public DuplicateMemberEmailException() {
        super("Email này đã được đăng ký.");
    }
}
