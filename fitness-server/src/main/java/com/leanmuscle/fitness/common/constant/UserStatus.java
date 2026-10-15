package com.leanmuscle.fitness.common.constant;

/** 小程序用户状态（app_user.status） */
public final class UserStatus {
    private UserStatus() {}

    /** 正常 */
    public static final int NORMAL = 0;
    /** 已封禁 */
    public static final int BANNED = 1;
    /** 注销冷静期中 */
    public static final int DELETING = 2;
    /** 已注销（数据已删除，账号匿名化） */
    public static final int DELETED = 3;
}
