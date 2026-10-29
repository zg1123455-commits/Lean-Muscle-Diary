package com.leanmuscle.fitness.common.util;

import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;

import java.time.LocalDate;
import java.time.ZoneId;

/** 业务日期统一按北京时间；用户提交的日期只接受最近 400 天到明天（防止乱填远古 / 未来日期） */
public final class DateUtils {
    public static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");

    private DateUtils() {}

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    public static LocalDate requireRecent(LocalDate d) {
        LocalDate t = today();
        if (d == null || d.isBefore(t.minusDays(400)) || d.isAfter(t.plusDays(1))) throw new BizException(ErrorCode.OUT_OF_RANGE, "日期超出范围");
        return d;
    }

    /** 查询天数限制在 1–400 */
    public static LocalDate startOfLastDays(int days) {
        return today().minusDays(Math.max(1, Math.min(400, days)) - 1L);
    }
}
