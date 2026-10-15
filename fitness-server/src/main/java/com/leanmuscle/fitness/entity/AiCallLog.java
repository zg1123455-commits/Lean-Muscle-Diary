package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** AI 调用日志（不含对话内容）（表 ai_call_log） */
@Data
@TableName("ai_call_log")
public class AiCallLog {
    /** 主键 */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;
    /** 用户 ID */
    private Long userId;
    /** 场景 */
    private String scene;
    /** 服务商 */
    private Long providerId;
    /** 模型 */
    private String model;
    /** 输入 token */
    private Integer promptTokens;
    /** 输出 token */
    private Integer completionTokens;
    /** 耗时毫秒 */
    private Integer latencyMs;
    /** 是否成功 */
    private Boolean success;
    /** 错误类型 */
    private String error;
    /** 调用时间 */
    private LocalDateTime createdAt;
}
