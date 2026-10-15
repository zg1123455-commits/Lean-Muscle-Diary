package com.leanmuscle.fitness.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** MinIO（fitness.minio.*）：endpoint 是后端内网访问地址；publicEndpoint 是生成给小程序的下载地址用的域名（经 Nginx 转发） */
@ConfigurationProperties(prefix = "fitness.minio")
public record MinioProperties(String endpoint, String publicEndpoint, String accessKey, String secretKey, String bucket) {}
