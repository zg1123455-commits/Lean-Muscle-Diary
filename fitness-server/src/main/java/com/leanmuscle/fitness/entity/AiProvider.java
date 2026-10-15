package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** AI 服务商（表 ai_provider） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("ai_provider")
public class AiProvider extends BaseEntity {
    /** 名称 */
    private String name;
    /** 接口地址 */
    private String baseUrl;
    /** 加密后的 API Key */
    private String apiKeyEnc;
    /** 默认模型 */
    private String defaultModel;
    /** 是否启用 */
    private Boolean enabled;
    /** 超时毫秒 */
    private Integer timeoutMs;
    /** 每百万 token 价格（分） */
    private Integer pricePerMTokens;
    /** 说明 */
    private String remark;
}
