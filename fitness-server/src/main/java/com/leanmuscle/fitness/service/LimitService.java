package com.leanmuscle.fitness.service;

import java.util.Map;

/**
 * 边界值：用户输入的数值范围、文本长度、文件大小（系统参数 limits，后台可改）。
 * 同一份规则通过启动配置下发给小程序做前端提示，后端始终再校验一次。
 * 格式：{"body.weight":{"min":20,"max":300}, "text.chat":{"maxLen":500}, "file.ai":{"maxBytes":5242880}}
 */
public interface LimitService {
    /** 数值不在 [min, max] 内抛 OUT_OF_RANGE */
    void checkNumber(String key, double value);

    /** 字数超过 maxLen 抛 TOO_LARGE（按字符数，不按字节） */
    void checkText(String key, String value);

    /** 上限（文件大小、条数等），没配置用 def */
    long max(String key, long def);

    /** 下发给小程序的边界值表 */
    Map<String, Object> publicLimits();
}
