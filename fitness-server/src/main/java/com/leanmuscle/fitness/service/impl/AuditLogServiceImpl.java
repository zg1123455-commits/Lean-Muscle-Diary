package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.entity.AdminAuditLog;
import com.leanmuscle.fitness.entity.AdminUser;
import com.leanmuscle.fitness.mapper.AdminAuditLogMapper;
import com.leanmuscle.fitness.mapper.AdminUserMapper;
import com.leanmuscle.fitness.service.AuditLogService;
import com.leanmuscle.fitness.vo.admin.AuditLogVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuditLogServiceImpl implements AuditLogService {
    private final AdminAuditLogMapper adminAuditLogMapper;
    private final AdminUserMapper adminUserMapper;

    @Override
    public void record(AdminAuditLog log) {
        if (log.getAdminId() != null && log.getAdminName() == null) {
            AdminUser a = adminUserMapper.selectById(log.getAdminId());
            log.setAdminName(a == null ? null : a.getUsername());
        }
        adminAuditLogMapper.insert(log);
    }

    @Override
    public PageResult<AuditLogVO> page(int page, int size, Long adminId, String action) {
        LambdaQueryWrapper<AdminAuditLog> q = new LambdaQueryWrapper<AdminAuditLog>().orderByDesc(AdminAuditLog::getId);
        if (adminId != null) q.eq(AdminAuditLog::getAdminId, adminId);
        if (action != null && !action.isBlank()) q.like(AdminAuditLog::getAction, action);
        Page<AdminAuditLog> p = adminAuditLogMapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(l -> new AuditLogVO(l.getId(), l.getAdminId(), l.getAdminName(), l.getAction(), l.getTarget(),
                l.getDetail(), l.getSuccess(), l.getIp(), l.getTraceId(), l.getCreatedAt())).toList());
    }
}
