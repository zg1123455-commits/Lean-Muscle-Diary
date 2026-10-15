package com.leanmuscle.fitness.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 文件存储（fitness.storage.*）：type = minio（服务器）或 local（本机开发，存 localDir，下载地址前缀 localPublicBase） */
@ConfigurationProperties(prefix = "fitness.storage")
public record StorageProperties(String type, String localDir, String localPublicBase) {}
