package com.fit.file.api;

import com.fit.common.data.PageResult;

import java.time.LocalDateTime;

/** 文件模块对外接口。文件一律存私有桶，对外只给短时签名地址。 */
public interface FileApi {
    /** 文件必须属于该用户且用途一致，否则抛 NOT_FOUND（不暴露是否存在） */
    void requireOwned(String fileId, long userId, String purpose);

    /** 10 分钟有效的签名下载地址 */
    String url(String fileId);

    /** 读取内容（给 AI 识图用，转 base64） */
    byte[] read(String fileId);

    FileMeta meta(String fileId);

    PageResult<FileMeta> page(int page, int size, String purpose, Long userId);

    void delete(String fileId);

    record FileMeta(String id, Long userId, String purpose, String contentType, long size, LocalDateTime createdAt) {}
}
