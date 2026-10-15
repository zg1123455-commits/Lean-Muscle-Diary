package com.leanmuscle.fitness.vo.app;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 数据备份 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SnapshotVO {
    /** 数据格式版本 */
    private int version;
    /** JSON 文本 */
    private String data;
    /** 备份时间 */
    private LocalDateTime updatedAt;
}
