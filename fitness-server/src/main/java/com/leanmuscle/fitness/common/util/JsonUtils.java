package com.leanmuscle.fitness.common.util;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

/** 全局共用的 ObjectMapper（支持 Java 8 时间、忽略未知字段） */
public final class JsonUtils {
    public static final ObjectMapper M = new ObjectMapper().registerModule(new JavaTimeModule())
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    private JsonUtils() {}

    public static String write(Object o) {
        try {
            return M.writeValueAsString(o);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public static <T> T read(String s, Class<T> t) {
        try {
            return M.readValue(s, t);
        } catch (Exception e) {
            throw new IllegalArgumentException("JSON 格式不对", e);
        }
    }

    public static <T> T read(String s, TypeReference<T> t) {
        try {
            return M.readValue(s, t);
        } catch (Exception e) {
            throw new IllegalArgumentException("JSON 格式不对", e);
        }
    }
}
