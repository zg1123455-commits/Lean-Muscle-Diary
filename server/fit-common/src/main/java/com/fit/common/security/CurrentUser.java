package com.fit.common.security;

/** 当前请求的身份（由鉴权过滤器写入，请求结束清除）。小程序用户和管理员分开。 */
public final class CurrentUser {
    private static final ThreadLocal<Long> USER = new ThreadLocal<>();
    private static final ThreadLocal<Long> ADMIN = new ThreadLocal<>();

    private CurrentUser() {}

    public static void setUser(Long id) { USER.set(id); }
    public static void setAdmin(Long id) { ADMIN.set(id); }
    public static Long userIdOrNull() { return USER.get(); }
    public static Long adminIdOrNull() { return ADMIN.get(); }

    public static long userId() {
        Long id = USER.get();
        if (id == null) throw com.fit.common.error.BizException.of(com.fit.common.error.ErrorCode.UNAUTHORIZED);
        return id;
    }

    public static void clear() {
        USER.remove();
        ADMIN.remove();
    }
}
