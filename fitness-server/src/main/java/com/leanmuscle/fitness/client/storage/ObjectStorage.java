package com.leanmuscle.fitness.client.storage;

/** 文件存储：服务器用 MinIO（MinioStorage），本机开发用本地目录（LocalStorage），由 fitness.storage.type 选择 */
public interface ObjectStorage {
    void put(String key, byte[] data, String contentType);

    byte[] get(String key);

    /** 短时有效（10 分钟）的下载地址 */
    String signedUrl(String key);

    void remove(String key);
}
