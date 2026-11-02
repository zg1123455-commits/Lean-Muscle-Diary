package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.admin.AnalyticsVO;

/** 后台用户分析图表（只读聚合） */
public interface AnalyticsService {
    /** @param days 统计最近几天：7 / 30 / 90 */
    AnalyticsVO analytics(int days);
}
