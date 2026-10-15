package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 上传文件信息 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FileVO {
    /** 文件 ID */
    private String id;
    /** 上传用户 */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long userId;
    /** 用途 */
    private String purpose;
    /** 类型 */
    private String contentType;
    /** 字节数 */
    private long size;
    /** 上传时间 */
    private LocalDateTime createdAt;
}
