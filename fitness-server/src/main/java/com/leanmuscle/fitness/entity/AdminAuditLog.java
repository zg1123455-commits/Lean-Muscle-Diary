package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 后台操作审计日志（表 admin_audit_log） */
@Data
@TableName("admin_audit_log")
public class AdminAuditLog {
    /** 主键 */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;
    /** 管理员 ID */
    private Long adminId;
    /** 管理员账号 */
    private String adminName;
    /** 操作 */
    private String action;
    /** 请求方法和路径 */
    private String target;
    /** 参数摘要（敏感字段已打码） */
    private String detail;
    /** 是否成功 */
    private Boolean success;
    /** IP */
    private String ip;
    /** 链路 ID */
    private String traceId;
    /** 时间 */
    private LocalDateTime createdAt;
}
