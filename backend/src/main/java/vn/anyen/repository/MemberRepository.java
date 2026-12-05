package vn.anyen.repository;

import vn.anyen.model.MemberAccount;
import vn.anyen.model.MemberProfile;

public interface MemberRepository {
    MemberAccount findByEmail(String email);
    MemberProfile register(String email, String name, String phone, String passwordHash,
                           String sessionHash, String ip, String userAgent);
    boolean createSession(int accountId, String sessionHash, String ip, String userAgent);
    MemberProfile findBySession(String sessionHash);
    void revokeSession(String sessionHash);
}
