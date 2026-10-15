package com.leanmuscle.fitness.vo.admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** AI 今日调用统计 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiStatsVO {
    /** 调用次数 */
    private long calls;
    /** 失败次数 */
    private long failures;
    /** 失败率 % */
    private double failureRate;
    /** 消耗 token */
    private long tokens;
}
