package com.leanmuscle.fitness.vo.admin;

import java.time.LocalDate;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 用户训练概况 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TrainingSummaryVO {
    /** 训练总次数 */
    private long workouts;
    /** 近 30 天训练次数 */
    private long workouts30d;
    /** 最近训练日期 */
    private LocalDate lastDate;
    /** 最近 5 次 */
    private List<String> recent;
}
