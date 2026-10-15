package com.leanmuscle.fitness.common.util;

import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** 后台密码：BCrypt（强度 12）+ 强度规则 */
public final class PasswordUtils {
    private static final BCryptPasswordEncoder BCRYPT = new BCryptPasswordEncoder(12);
    /** 账号不存在时也跑一次同样耗时的比对，避免通过响应时间探测账号是否存在 */
    private static final String DUMMY_HASH = BCRYPT.encode("timing-equalizer-" + System.nanoTime());

    private PasswordUtils() {}

    public static String hash(String raw) {
        return BCRYPT.encode(raw);
    }

    /** hash 为 null 时也做一次比对（结果必为 false），耗时一致 */
    public static boolean matches(String raw, String hash) {
        boolean ok = BCRYPT.matches(raw == null ? "" : raw, hash == null ? DUMMY_HASH : hash);
        return ok && hash != null;
    }

    /** 至少 12 位，包含字母、数字和符号 */
    public static void checkStrength(String p) {
        if (p == null || p.length() < 12 || !p.matches(".*[A-Za-z].*") || !p.matches(".*\\d.*") || !p.matches(".*[^A-Za-z0-9].*"))
            throw new BizException(ErrorCode.BAD_REQUEST, "密码至少 12 位，包含字母、数字和符号");
    }
}
