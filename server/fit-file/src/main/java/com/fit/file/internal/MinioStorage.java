package com.fit.file.internal;

import io.minio.*;
import io.minio.http.Method;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.concurrent.TimeUnit;

@Component
@ConditionalOnProperty(name = "fit.storage", havingValue = "minio", matchIfMissing = true)
@EnableConfigurationProperties(MinioProperties.class)
public class MinioStorage implements ObjectStorage {
    private static final Logger log = LoggerFactory.getLogger(MinioStorage.class);
    private final MinioProperties props;
    private final MinioClient client;
    private final MinioClient signer;

    public MinioStorage(MinioProperties props) {
        this.props = props;
        this.client = MinioClient.builder().endpoint(props.endpoint()).credentials(props.accessKey(), props.secretKey()).region("us-east-1").build();
        String pub = props.publicEndpoint() == null || props.publicEndpoint().isBlank() ? props.endpoint() : props.publicEndpoint();
        this.signer = MinioClient.builder().endpoint(pub).credentials(props.accessKey(), props.secretKey()).region("us-east-1").build();
    }

    @PostConstruct
    void ensureBucket() {
        try {
            if (!client.bucketExists(BucketExistsArgs.builder().bucket(props.bucket()).build()))
                client.makeBucket(MakeBucketArgs.builder().bucket(props.bucket()).build());
        } catch (Exception e) {
            log.warn("MinIO 暂不可用: {}", e.getMessage());
        }
    }

    @Override
    public void put(String key, byte[] data, String type) {
        try (InputStream in = new ByteArrayInputStream(data)) {
            client.putObject(PutObjectArgs.builder().bucket(props.bucket()).object(key).stream(in, data.length, -1).contentType(type).build());
        } catch (Exception e) {
            throw new IllegalStateException("写入 MinIO 失败", e);
        }
    }

    @Override
    public byte[] get(String key) {
        try (InputStream in = client.getObject(GetObjectArgs.builder().bucket(props.bucket()).object(key).build())) {
            return in.readAllBytes();
        } catch (Exception e) {
            throw new IllegalStateException("读取 MinIO 失败", e);
        }
    }

    @Override
    public String signedUrl(String key) {
        try {
            return signer.getPresignedObjectUrl(GetPresignedObjectUrlArgs.builder().method(Method.GET).bucket(props.bucket()).object(key).expiry(10, TimeUnit.MINUTES).build());
        } catch (Exception e) {
            throw new IllegalStateException("生成下载地址失败", e);
        }
    }

    @Override
    public void remove(String key) {
        try {
            client.removeObject(RemoveObjectArgs.builder().bucket(props.bucket()).object(key).build());
        } catch (Exception e) {
            log.warn("删除对象失败 {}", key);
        }
    }

    @Override
    public boolean clientUpload() {
        return false;
    }
}
