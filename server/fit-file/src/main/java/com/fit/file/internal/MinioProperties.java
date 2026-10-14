package com.fit.file.internal;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** endpoint：服务端内网访问 MinIO 的地址；publicEndpoint：生成给客户端的签名地址用的域名（经 Nginx 转发） */
@ConfigurationProperties(prefix = "fit.minio")
public record MinioProperties(String endpoint, String publicEndpoint, String accessKey, String secretKey, String bucket) {}
