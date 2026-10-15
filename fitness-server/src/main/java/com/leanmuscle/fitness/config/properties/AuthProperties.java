package com.leanmuscle.fitness.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 小程序登录令牌配置（fitness.auth.*）
 * jwtSecret：base64，至少 32 字节；accessTtlSec：访问令牌 2 小时；refreshTtlSec：刷新令牌 30 天；
 * signWindowSec：请求签名时间戳允许的偏差（防重放窗口）。
 */
@ConfigurationProperties(prefix = "fitness.auth")
public record AuthProperties(String jwtSecret, long accessTtlSec, long refreshTtlSec, long signWindowSec) {
    public AuthProperties {
        if (accessTtlSec <= 0) accessTtlSec = 7200;
        if (refreshTtlSec <= 0) refreshTtlSec = 30L * 86400;
        if (signWindowSec <= 0) signWindowSec = 300;
    }
}
