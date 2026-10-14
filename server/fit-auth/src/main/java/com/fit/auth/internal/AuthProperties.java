package com.fit.auth.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * jwtSecret：base64，至少 32 字节，来自环境变量。
 * accessTtlSec / refreshTtlSec：访问令牌 2 小时，刷新令牌 30 天。
 * signWindowSec：签名时间戳允许的偏差（防重放窗口）。
 */
@ConfigurationProperties(prefix = "fit.auth")
public record AuthProperties(String jwtSecret, long accessTtlSec, long refreshTtlSec, long signWindowSec) {
    public AuthProperties {
        if (accessTtlSec <= 0) accessTtlSec = 7200;
        if (refreshTtlSec <= 0) refreshTtlSec = 30L * 86400;
        if (signWindowSec <= 0) signWindowSec = 300;
    }
}
