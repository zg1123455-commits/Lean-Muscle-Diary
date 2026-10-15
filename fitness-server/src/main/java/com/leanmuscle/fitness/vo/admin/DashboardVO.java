package com.leanmuscle.fitness.vo.admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 数据看板 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DashboardVO {
    /** 用户总数 */
    private long usersTotal;
    /** 封禁数 */
    private long usersBanned;
    /** 注销中 */
    private long usersDeleting;
    /** 今日活跃 */
    private long dau;
    /** 7 日活跃 */
    private long wau;
    /** AI 今日调用 */
    private AiStatsVO ai;
}
