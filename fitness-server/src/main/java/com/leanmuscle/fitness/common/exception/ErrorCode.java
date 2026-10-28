package com.leanmuscle.fitness.common.exception;

/** 业务错误码。1xxx 通用，2xxx 鉴权，3xxx 业务，9xxx 系统。客户端按 code 处理，msg 直接展示给用户。 */
public enum ErrorCode {
    BAD_REQUEST(1000, "参数不正确"),
    OUT_OF_RANGE(1001, "数值超出允许范围"),
    TOO_LARGE(1002, "内容太大"),
    TOO_MANY_REQUESTS(1003, "操作太频繁，请稍后再试"),
    NOT_FOUND(1004, "内容不存在"),
    CONFLICT(1005, "数据已被修改，请刷新后重试"),
    UNAUTHORIZED(2001, "请先登录"),
    TOKEN_EXPIRED(2002, "登录已过期"),
    BAD_SIGNATURE(2003, "请求签名不正确"),
    REPLAY(2004, "重复的请求"),
    FORBIDDEN(2005, "没有权限"),
    BANNED(2006, "账号已被停用"),
    PRIVACY_REQUIRED(2007, "请先同意隐私政策"),
    ADMIN_LOCKED(2008, "登录失败次数太多，请 15 分钟后再试"),
    ADMIN_OTP(2009, "需要二次验证码"),
    AI_QUOTA(3001, "今天的免费次数用完了，明天 0 点恢复"),
    AI_UNAVAILABLE(3002, "AI 服务暂时不可用"),
    CONTENT_RISK(3003, "内容不合规，请修改后重试"),
    FEATURE_OFF(3004, "这个功能暂未开放"),
    FILE_TYPE(3005, "不支持的文件类型"),
    WX_LOGIN(3006, "微信登录失败，请重试"),
    WX_WERUN(3007, "微信运动步数读取失败，请重试"),
    INTERNAL(9000, "服务繁忙，请稍后再试");

    public final int code;
    public final String msg;

    ErrorCode(int code, String msg) {
        this.code = code;
        this.msg = msg;
    }

    /** 接口返回时的 HTTP 状态码：鉴权类 401/403，限流 429，其余业务错误 200（看 code） */
    public int httpStatus() {
        return switch (this) {
            case UNAUTHORIZED, TOKEN_EXPIRED -> 401;
            case BAD_SIGNATURE, REPLAY, FORBIDDEN, BANNED, PRIVACY_REQUIRED -> 403;
            case TOO_MANY_REQUESTS -> 429;
            default -> 200;
        };
    }

    /** 安全过滤器拦下请求时的 HTTP 状态码（请求没进到业务代码，一律按拒绝处理） */
    public int filterStatus() {
        return switch (this) {
            case UNAUTHORIZED, TOKEN_EXPIRED -> 401;
            case TOO_MANY_REQUESTS -> 429;
            case TOO_LARGE -> 413;
            default -> 403;
        };
    }
}
