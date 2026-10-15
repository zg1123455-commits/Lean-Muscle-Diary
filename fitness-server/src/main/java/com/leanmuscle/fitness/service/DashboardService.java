package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.admin.DashboardVO;
import com.leanmuscle.fitness.vo.admin.UserOverviewVO;

/** 后台数据看板 */
public interface DashboardService {
    DashboardVO overview();

    /** 某个用户的训练 / 饮食 / 身体概况 */
    UserOverviewVO userOverview(long userId);
}
