package com.leanmuscle.fitness.service;

/** 注销：冷静期结束后删除用户的全部数据，账号匿名化（保留 ID 供审计） */
public interface AccountDeletionService {
    /** 定时任务调用：处理所有冷静期已过的账号 */
    void purgeExpiredAccounts();
}
