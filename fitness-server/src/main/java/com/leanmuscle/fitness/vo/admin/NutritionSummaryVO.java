package com.leanmuscle.fitness.vo.admin;

import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 用户饮食概况 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class NutritionSummaryVO {
    /** 近 30 天记录餐数 */
    private long meals30d;
    /** 近 30 天记录天数 */
    private int days30d;
    /** 日均蛋白质 g */
    private int avgProtein30d;
    /** 最近 5 条 */
    private List<String> recent;
}
