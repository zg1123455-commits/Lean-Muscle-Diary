package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDate;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 某天的身体数据（整天覆盖写入，空值也要写入，所以更新策略为 ALWAYS）（表 body_daily） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("body_daily")
public class BodyDaily extends BaseEntity {
    /** 用户 ID */
    private Long userId;
    /** 日期 */
    private LocalDate day;
    /** 体重 kg */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double weight;
    /** 体脂率 % */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double bf;
    /** 步数 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Integer steps;
    /** 睡眠小时 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double sleep;
    /** 有氧分钟 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Integer cardio;
    /** 腰围 cm */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double waist;
    /** 胸围 cm */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double chest;
    /** 臂围 cm */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double arm;
    /** 颈围 cm */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double neck;
    /** 臀围 cm */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Double hip;
    /** 饮水 ml */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Integer water;
    /** 精神 0 很累 / 1 一般 / 2 好 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Integer energy;
    /** 补剂打卡 JSON */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String supp;
    /** 不适部位 JSON */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String pain;
    /** 不适程度 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Integer painLevel;
}
