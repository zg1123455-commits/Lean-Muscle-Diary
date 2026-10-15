package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 后台管理员（表 admin_user） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("admin_user")
public class AdminUser extends BaseEntity {
    /** 账号 */
    private String username;
    /** 显示名 */
    private String displayName;
    /** BCrypt 密码 */
    private String passwordHash;
    /** 加密后的二次验证密钥 */
    private String totpSecretEnc;
    /** 角色编码，逗号分隔 */
    private String roleCodes;
    /** 是否启用 */
    private Boolean enabled;
    /** 下次登录必须改密码 */
    private Boolean mustChangePwd;
    /** 最近登录时间 */
    private LocalDateTime lastLoginAt;
    /** 最近登录 IP */
    private String lastLoginIp;
}
