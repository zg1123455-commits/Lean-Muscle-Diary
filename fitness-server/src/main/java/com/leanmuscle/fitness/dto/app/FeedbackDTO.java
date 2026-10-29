package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** 意见反馈 */
@Data
public class FeedbackDTO {
    /** 反馈内容 */
    @NotBlank @Size(max = 500)
    private String content;
    /** 联系方式（选填） */
    @Size(max = 64)
    private String contact;
    /** 本机操作日志（用户勾选才传），最多 100 条 */
    @Size(max = 100)
    private java.util.List<@Size(max = 300) String> opLog;
    /** 小程序版本 */
    @Size(max = 32)
    private String appVersion;
}
