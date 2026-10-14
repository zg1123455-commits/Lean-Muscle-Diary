package com.fit.admin.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDateTime;

public final class Entities {
    private Entities() {}

    @TableName("admin_user")
    public static class AdminUser extends BaseEntity {
        public String username;
        public String displayName;
        public String passwordHash;
        public String totpSecretEnc;
        public String roleCodes;
        public Boolean enabled;
        public Boolean mustChangePwd;
        public LocalDateTime lastLoginAt;
        public String lastLoginIp;
    }

    @TableName("admin_role")
    public static class AdminRole {
        @TableId(type = IdType.INPUT)
        public String code;
        public String name;
        public String permissions;
        public LocalDateTime updatedAt;
    }

    @TableName("admin_audit_log")
    public static class AuditLog {
        @TableId(type = IdType.ASSIGN_ID)
        public Long id;
        public Long adminId;
        public String adminName;
        public String action;
        public String target;
        public String detail;
        public Boolean success;
        public String ip;
        public String traceId;
        public LocalDateTime createdAt;
    }
}
