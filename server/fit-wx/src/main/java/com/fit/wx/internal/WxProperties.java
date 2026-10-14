package com.fit.wx.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * fit.wx.appid / secret 来自环境变量；mock=true 时不访问微信（本地开发、自动化测试用，生产禁止开启）。
 */
@ConfigurationProperties(prefix = "fit.wx")
public record WxProperties(String appid, String secret, boolean mock) {}
