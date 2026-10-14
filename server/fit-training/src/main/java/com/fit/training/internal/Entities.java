package com.fit.training.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDate;

public final class Entities {
    private Entities() {}

    @TableName("workout")
    public static class Workout extends BaseEntity {
        public Long userId;
        public String clientId;
        public LocalDate workDate;
        public String dayName;
        public Integer planIndex;
        public Integer volume;
        public Integer kcal;
        public Integer durationMin;
        public Integer setsCount;
    }

    @TableName("workout_set")
    public static class WorkoutSet {
        @TableId(type = IdType.ASSIGN_ID)
        public Long id;
        public Long workoutId;
        public Long userId;
        public String exercise;
        public Integer exSeq;
        public Integer lo;
        public Integer hi;
        public Boolean big;
        public Integer setNo;
        public Double weight;
        public Integer reps;
        public String feel;
    }
}
