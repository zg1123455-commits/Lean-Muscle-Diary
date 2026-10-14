package com.fit.file.internal;

import com.fit.common.crypto.Hash;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * 本地开发用：文件存本机目录（fit.storage=local），下载地址由后端签名（10 分钟有效），经 /files/** 读取。
 * 只用于本地联调，生产用 MinIO 或云托管对象存储。
 */
@Component
@ConditionalOnProperty(name = "fit.storage", havingValue = "local")
public class LocalStorage implements ObjectStorage {
    private final Path root;
    private final String publicBase;
    private final String signKey;

    public LocalStorage(@Value("${fit.local-storage.dir:./data/files}") String dir,
                        @Value("${fit.local-storage.public-base:http://127.0.0.1:8080}") String publicBase,
                        @Value("${fit.crypto.key}") String signKey) throws IOException {
        this.root = Path.of(dir).toAbsolutePath().normalize();
        Files.createDirectories(root);
        this.publicBase = publicBase.replaceAll("/+$", "");
        this.signKey = signKey;
    }

    Path resolve(String key) {
        if (key == null || !key.matches("[a-z]+/\\d{4}-\\d{2}-\\d{2}/[0-9a-f]{32}\\.[a-z]{3,4}")) throw new IllegalArgumentException("非法文件键");
        Path p = root.resolve(key).normalize();
        if (!p.startsWith(root)) throw new IllegalArgumentException("非法文件键");
        return p;
    }

    @Override
    public void put(String key, byte[] data, String contentType) {
        try {
            Path p = resolve(key);
            Files.createDirectories(p.getParent());
            Files.write(p, data);
        } catch (IOException e) {
            throw new IllegalStateException("写入本地文件失败", e);
        }
    }

    @Override
    public byte[] get(String key) {
        try {
            return Files.readAllBytes(resolve(key));
        } catch (IOException e) {
            throw new IllegalStateException("读取本地文件失败", e);
        }
    }

    @Override
    public String signedUrl(String key) {
        long exp = System.currentTimeMillis() / 1000 + 600;
        return publicBase + "/files/" + key + "?e=" + exp + "&s=" + sign(key, exp);
    }

    public boolean verify(String key, long exp, String sig) {
        return exp >= System.currentTimeMillis() / 1000 && Hash.safeEquals(sign(key, exp), sig);
    }

    private String sign(String key, long exp) {
        return Hash.hmacSha256Hex(signKey, key + ":" + exp);
    }

    @Override
    public void remove(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException ignored) {
            // 删不掉也不影响业务，元数据已删除
        }
    }

    @Override
    public boolean clientUpload() {
        return false;
    }
}
