package com.fit.admin.internal;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

public final class Mappers {
    private Mappers() {}

    @Mapper
    public interface AdminUserMapper extends BaseMapper<Entities.AdminUser> {}

    @Mapper
    public interface AdminRoleMapper extends BaseMapper<Entities.AdminRole> {}

    @Mapper
    public interface AuditMapper extends BaseMapper<Entities.AuditLog> {}
}
