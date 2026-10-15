package com.leanmuscle.fitness.vo.admin;

import java.time.LocalDate;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 用户身体数据概况 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class BodySummaryVO {
    /** 近 30 天记录天数 */
    private int days30d;
    /** 最新体重 */
    private Double latestWeight;
    /** 最新记录日期 */
    private LocalDate latestDate;
    /** 30 天体重变化 */
    private Double weightChange30d;
}
