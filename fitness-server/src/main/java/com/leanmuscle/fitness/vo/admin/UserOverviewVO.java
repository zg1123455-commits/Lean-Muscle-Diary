package com.leanmuscle.fitness.vo.admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 用户健康数据概况 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserOverviewVO {
    /** 训练 */
    private TrainingSummaryVO training;
    /** 饮食 */
    private NutritionSummaryVO nutrition;
    /** 身体 */
    private BodySummaryVO body;
}
