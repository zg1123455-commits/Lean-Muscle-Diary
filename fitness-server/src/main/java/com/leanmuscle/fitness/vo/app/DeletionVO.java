package com.leanmuscle.fitness.vo.app;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 注销申请结果 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DeletionVO {
    /** 冷静期结束、数据删除的时间 */
    private LocalDateTime scheduledAt;
}
