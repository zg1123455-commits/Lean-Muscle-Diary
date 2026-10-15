package com.leanmuscle.fitness.dto.admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 新建 / 修改 AI 服务商（id 为空=新建；apiKey 为空=不修改） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiProviderDTO {
    /** ID */
    private Long id;
    /** 名称 */
    private String name;
    /** 接口地址 */
    private String baseUrl;
    /** API Key */
    private String apiKey;
    /** 默认模型 */
    private String defaultModel;
    /** 是否启用 */
    private boolean enabled;
    /** 超时毫秒 */
    private int timeoutMs;
    /** 每百万 token 价格（分） */
    private int pricePerMTokens;
    /** 说明 */
    private String remark;
}
