package com.leanmuscle.fitness.vo.app;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 上传结果 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FileUploadVO {
    /** 文件 ID */
    private String id;
    /** 下载地址（10 分钟有效） */
    private String url;
}
