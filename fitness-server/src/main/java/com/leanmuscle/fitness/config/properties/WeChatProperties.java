package com.leanmuscle.fitness.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 微信小程序配置（fitness.wechat.*）。mock=true 时不访问微信（只用于本地开发，生产禁止开启） */
@ConfigurationProperties(prefix = "fitness.wechat")
public record WeChatProperties(String appid, String secret, boolean mock) {}
