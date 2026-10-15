package com.leanmuscle.fitness.common.result;

import com.leanmuscle.fitness.security.TraceIdFilter;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.slf4j.MDC;

/** 统一返回体：code=0 成功，其他为业务错误码（见 ErrorCode）；traceId 用于按日志排查问题 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Result<T> {
    private int code;
    private String msg;
    private T data;
    private String traceId;

    public static <T> Result<T> ok(T data) {
        return new Result<>(0, "ok", data, MDC.get(TraceIdFilter.MDC_KEY));
    }

    public static Result<Void> ok() {
        return ok(null);
    }

    public static <T> Result<T> fail(int code, String msg) {
        return new Result<>(code, msg, null, MDC.get(TraceIdFilter.MDC_KEY));
    }
}
