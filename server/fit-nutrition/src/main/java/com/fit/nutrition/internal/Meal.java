package com.fit.nutrition.internal;

import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDate;

@TableName("meal")
public class Meal extends BaseEntity {
    public Long userId;
    public String clientId;
    public LocalDate mealDate;
    public String slot;
    public String text;
    public Integer protein;
    public Integer kcal;
    public String source;
}
