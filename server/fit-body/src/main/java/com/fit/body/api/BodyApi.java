package com.fit.body.api;

import java.time.LocalDate;

/** 身体数据模块对外接口（管理后台看用户概况用） */
public interface BodyApi {
    Summary summary(long userId);

    record Summary(int days30d, Double latestWeight, LocalDate latestDate, Double weightChange30d) {}
}
