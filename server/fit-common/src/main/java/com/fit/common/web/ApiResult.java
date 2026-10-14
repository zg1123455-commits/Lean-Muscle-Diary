package com.fit.common.web;

import org.slf4j.MDC;

/** 统一返回体：code=0 成功；其他为业务错误码。traceId 用于用户反馈问题时定位日志。 */
public record ApiResult<T>(int code, String msg, T data, String traceId) {

    public static <T> ApiResult<T> ok(T data) {
        return new ApiResult<>(0, "ok", data, MDC.get(TraceIdFilter.MDC_KEY));
    }

    public static ApiResult<Void> ok() {
        return ok(null);
    }

    public static <T> ApiResult<T> fail(int code, String msg) {
        return new ApiResult<>(code, msg, null, MDC.get(TraceIdFilter.MDC_KEY));
    }
}
