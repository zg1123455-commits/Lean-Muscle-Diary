package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.entity.AdminAuditLog;
import com.leanmuscle.fitness.vo.admin.AuditLogVO;

/** 后台操作审计日志 */
public interface AuditLogService {
    /** 写一条审计日志（没填管理员账号时按 ID 补上） */
    void record(AdminAuditLog log);

    PageResult<AuditLogVO> page(int page, int size, Long adminId, String action);
}
