package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDate;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 一餐饮食记录（表 meal） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("meal")
public class Meal extends BaseEntity {
    /** 用户 ID */
    private Long userId;
    /** 客户端生成的 ID（幂等） */
    private String clientId;
    /** 日期 */
    private LocalDate mealDate;
    /** 餐次 */
    private String slot;
    /** 吃了什么 */
    private String text;
    /** 蛋白质 g */
    private Integer protein;
    /** 热量 kcal */
    private Integer kcal;
    /** 来源 */
    private String source;
    /** 脂肪 g */
    private Integer fat;
    /** 碳水 g */
    private Integer carb;
    /** 膳食纤维 g */
    private Integer fiber;
}
