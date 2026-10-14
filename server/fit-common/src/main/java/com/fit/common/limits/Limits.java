package com.fit.common.limits;

/**
 * 边界值：所有用户输入的数值范围、文本长度、文件大小都从这里取（数据库 sys_config.limits，后台可改）。
 * 同一份规则通过启动配置下发给小程序做前端提示，后端始终再校验一次。
 */
public interface Limits {
    /** 数值是否在 [min, max] 内，否则抛 OUT_OF_RANGE */
    void checkNumber(String key, double value);

    /** 文本长度不超过 maxLen，否则抛 TOO_LARGE */
    void checkText(String key, String value);

    /** 取上限（文件大小、条数等），没配置时用默认值 */
    long max(String key, long def);
}
