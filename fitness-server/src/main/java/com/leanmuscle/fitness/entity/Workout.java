package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDate;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 一次训练（表 workout） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("workout")
public class Workout extends BaseEntity {
    /** 用户 ID */
    private Long userId;
    /** 客户端生成的 ID（幂等） */
    private String clientId;
    /** 训练日期 */
    private LocalDate workDate;
    /** 计划日名称（推/拉/腿） */
    private String dayName;
    /** 计划中的第几天 */
    private Integer planIndex;
    /** 总容量 kg */
    private Integer volume;
    /** 消耗热量 */
    private Integer kcal;
    /** 时长分钟 */
    private Integer durationMin;
    /** 总组数 */
    private Integer setsCount;
}
