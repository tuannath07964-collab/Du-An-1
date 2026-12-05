package vn.anyen.service;

import vn.anyen.model.MemberAccount;
import vn.anyen.model.MemberProfile;
import vn.anyen.repository.MemberRepository;
import vn.anyen.security.PasswordHasher;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Objects;

public final class MemberService {
    private static final String DUMMY_HASH=PasswordHasher.hash("unavailable-member".toCharArray());
    private static final SecureRandom RANDOM=new SecureRandom();
    private final MemberRepository repository;

    public MemberService(MemberRepository repository) {
        this.repository=Objects.requireNonNull(repository);
    }

    public AuthenticatedMember register(String name,String phone,String email,char[] password,
                                        String ip,String userAgent) {
        try {
            String normalizedName=name==null ? "" : name.strip();
            String normalizedEmail=normalizeEmail(email);
            String normalizedPhone=normalizePhone(phone);
            validateRegistration(normalizedName,normalizedEmail,normalizedPhone,password);
            String encodedPassword=PasswordHasher.hash(password);
            String token=newSessionToken();
            MemberProfile profile=repository.register(normalizedEmail,normalizedName,normalizedPhone,
                encodedPassword,tokenHash(token),ip,userAgent);
            return new AuthenticatedMember(token,profile);
        } finally {
            if (password!=null) java.util.Arrays.fill(password,'\0');
        }
    }

    public AuthenticatedMember login(String email,char[] password,String ip,String userAgent) {
        try {
            String normalizedEmail=normalizeEmail(email);
            MemberAccount account=null;
            if (isValidEmail(normalizedEmail)) account=repository.findByEmail(normalizedEmail);
            String encoded=account==null ? DUMMY_HASH : account.passwordHash();
            boolean verified=PasswordHasher.verify(password,encoded);
            if (!verified || account==null || !account.active() || !account.customerRole()) return null;
            String token=newSessionToken();
            String hash=tokenHash(token);
            if (!repository.createSession(account.accountId(),hash,ip,userAgent)) return null;
            MemberProfile profile=repository.findBySession(hash);
            if (profile==null) {
                repository.revokeSession(hash);
                return null;
            }
            return new AuthenticatedMember(token,profile);
        } finally {
            if (password!=null) java.util.Arrays.fill(password,'\0');
        }
    }

    public MemberProfile current(String token) {
        if (token==null || !token.matches("[A-Za-z0-9_-]{40,50}")) return null;
        return repository.findBySession(tokenHash(token));
    }

    public void logout(String token) {
        if (token!=null && token.matches("[A-Za-z0-9_-]{40,50}"))
            repository.revokeSession(tokenHash(token));
    }

    private static void validateRegistration(String name,String email,String phone,char[] password) {
        if (name.length()<2 || name.length()>150) throw new IllegalArgumentException("Họ tên phải từ 2 đến 150 ký tự.");
        if (!isValidEmail(email)) throw new IllegalArgumentException("Email không đúng định dạng.");
        if (!phone.matches("0[0-9]{9}") || phone.equals("0000000000"))
            throw new IllegalArgumentException("Số điện thoại phải gồm 10 chữ số hợp lệ.");
        if (password==null || password.length<8 || password.length>128 || blank(password))
            throw new IllegalArgumentException("Mật khẩu phải có từ 8 đến 128 ký tự.");
    }

    private static boolean blank(char[] password) {
        for (char character:password)
            if (!Character.isWhitespace(character)) return false;
        return true;
    }

    private static String normalizeEmail(String email) {
        return email==null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    private static boolean isValidEmail(String email) {
        return email.length()<=254 && email.matches("[^@\\s]+@[^@\\s]+");
    }

    private static String normalizePhone(String phone) {
        return phone==null ? "" : phone.replaceAll("(?U)[\\s().-]","").replaceFirst("^\\+?84","0");
    }

    private static String newSessionToken() {
        byte[] bytes=new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String tokenHash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is unavailable.",error);
        }
    }

    public record AuthenticatedMember(String token,MemberProfile member) {}
}
