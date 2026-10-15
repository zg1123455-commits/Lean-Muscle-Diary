package com.leanmuscle.fitness.common.context;

import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;

/** 当前请求的身份（由鉴权过滤器写入，请求结束清除）。小程序用户和后台管理员分开存。 */
public final class UserContext {
    private static final ThreadLocal<Long> USER = new ThreadLocal<>();
    private static final ThreadLocal<Long> ADMIN = new ThreadLocal<>();

    private UserContext() {}

    public static void setUserId(Long id) { USER.set(id); }
    public static void setAdminId(Long id) { ADMIN.set(id); }
    public static Long userIdOrNull() { return USER.get(); }
    public static Long adminIdOrNull() { return ADMIN.get(); }

    /** 当前小程序用户 ID，未登录抛 UNAUTHORIZED */
    public static long userId() {
        Long id = USER.get();
        if (id == null) throw BizException.of(ErrorCode.UNAUTHORIZED);
        return id;
    }

    /** 当前管理员 ID，未登录抛 UNAUTHORIZED */
    public static long adminId() {
        Long id = ADMIN.get();
        if (id == null) throw BizException.of(ErrorCode.UNAUTHORIZED);
        return id;
    }

    public static void clear() {
        USER.remove();
        ADMIN.remove();
    }
}
