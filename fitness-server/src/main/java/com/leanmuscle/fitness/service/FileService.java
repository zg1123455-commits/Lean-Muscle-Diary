package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.vo.admin.FileVO;
import com.leanmuscle.fitness.vo.app.FileUploadVO;

/** 文件：私有存储，对外只给 10 分钟有效的签名地址 */
public interface FileService {
    /** 小程序上传：校验用途、频率、大小、真实类型；JPEG 去掉 EXIF */
    FileUploadVO upload(long userId, String purpose, byte[] data);

    /** 文件必须属于该用户且用途一致，否则抛 NOT_FOUND（不暴露是否存在） */
    void requireOwned(String fileId, long userId, String purpose);

    String getUrl(String fileId);

    /** 读取内容（AI 识图用） */
    byte[] read(String fileId);

    FileVO getMeta(String fileId);

    // ── 后台 ──
    PageResult<FileVO> page(int page, int size, String purpose, Long userId);

    void delete(String fileId);

    void deleteByUser(long userId);
}
