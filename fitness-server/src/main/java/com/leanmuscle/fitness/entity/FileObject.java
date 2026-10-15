package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 上传文件（表 file_object） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("file_object")
public class FileObject extends BaseEntity {
    /** 上传用户 */
    private Long userId;
    /** 用途，见 FilePurpose */
    private String purpose;
    /** 存储路径 */
    private String objectKey;
    /** 真实类型 */
    private String contentType;
    /** 字节数 */
    private Long size;
    /** 内容摘要 */
    private String sha256;
}
