package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** AI 调用日志 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiCallLogVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 用户 ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long userId;
    /** 场景 */
    private String scene;
    /** 服务商 */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long providerId;
    /** 模型 */
    private String model;
    /** 输入 token */
    private int promptTokens;
    /** 输出 token */
    private int completionTokens;
    /** 耗时 */
    private int latencyMs;
    /** 是否成功 */
    private boolean success;
    /** 错误 */
    private String error;
    /** 时间 */
    private LocalDateTime createdAt;
}
