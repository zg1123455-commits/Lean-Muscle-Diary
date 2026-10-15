package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** AI 服务商（Key 只显示首尾） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiProviderVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 名称 */
    private String name;
    /** 接口地址 */
    private String baseUrl;
    /** 打码后的 Key */
    private String apiKeyMasked;
    /** 默认模型 */
    private String defaultModel;
    /** 是否启用 */
    private boolean enabled;
    /** 超时毫秒 */
    private int timeoutMs;
    /** 价格 */
    private int pricePerMTokens;
    /** 说明 */
    private String remark;
}
