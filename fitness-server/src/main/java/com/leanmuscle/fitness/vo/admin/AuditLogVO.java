package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 审计日志 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AuditLogVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 管理员 ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long adminId;
    /** 管理员账号 */
    private String adminName;
    /** 操作 */
    private String action;
    /** 请求 */
    private String target;
    /** 参数摘要 */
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
