package com.leanmuscle.fitness.common.exception;

/** 业务异常：携带错误码，message 可直接展示给用户（不得包含内部细节） */
public class BizException extends RuntimeException {
    private final ErrorCode code;

    public BizException(ErrorCode code) {
        this(code, code.msg);
    }

    public BizException(ErrorCode code, String msg) {
        super(msg, null, false, false);
        this.code = code;
    }

    public ErrorCode code() {
        return code;
    }

    public static BizException of(ErrorCode code) {
        return new BizException(code);
    }
}
