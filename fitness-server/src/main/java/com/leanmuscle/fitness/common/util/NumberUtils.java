package com.leanmuscle.fitness.common.util;

/** 数字转展示文本 */
public final class NumberUtils {
    private NumberUtils() {}

    /** 整数不带小数点（60.0 → "60"），其余原样（62.5 → "62.5"）；null → "" */
    public static String plain(Double v) {
        if (v == null) return "";
        return v == Math.rint(v) ? String.valueOf(v.longValue()) : String.valueOf(v);
    }
}
