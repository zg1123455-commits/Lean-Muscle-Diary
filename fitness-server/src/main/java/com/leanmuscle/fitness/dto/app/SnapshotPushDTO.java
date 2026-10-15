package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 上传整份数据备份 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SnapshotPushDTO {
    /** 数据格式版本 */
    @Min(1) @Max(1000)
    private int version;
    /** JSON 文本 */
    @NotBlank
    private String data;
}
