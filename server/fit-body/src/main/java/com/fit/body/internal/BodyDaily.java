package com.fit.body.internal;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDate;

/** 整天覆盖写入：空值也要写进去（用户把某项清空），所以字段更新策略为 ALWAYS */
@TableName("body_daily")
public class BodyDaily extends BaseEntity {
    public Long userId;
    public LocalDate day;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double weight;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double bf;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Integer steps;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double sleep;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Integer cardio;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double waist;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double chest;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double arm;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double neck;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Double hip;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Integer water;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Integer energy;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public String supp;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public String pain;
    @TableField(updateStrategy = FieldStrategy.ALWAYS) public Integer painLevel;
}
