package com.fit.training.api;

import java.time.LocalDate;
import java.util.List;

/** 训练模块对外接口（管理后台看用户概况用） */
public interface TrainingApi {
    Summary summary(long userId);

    record Summary(long workouts, long workouts30d, LocalDate lastDate, List<String> recent) {}
}
