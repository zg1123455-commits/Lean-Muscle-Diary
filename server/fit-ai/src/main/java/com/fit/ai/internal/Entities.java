package com.fit.ai.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDateTime;

/** AI 模块的表实体 */
public final class Entities {
    private Entities() {}

    @TableName("ai_provider")
    public static class AiProvider extends BaseEntity {
        public String name;
        public String baseUrl;
        public String apiKeyEnc;
        public String defaultModel;
        public Boolean enabled;
        public Integer timeoutMs;
        public Integer pricePerMTokens;
        public String remark;
    }

    @TableName("ai_scene")
    public static class AiScene {
        @TableId(type = IdType.INPUT)
        public String code;
        public String name;
        public Long providerId;
        public String model;
        public Double temperature;
        public Integer maxTokens;
        public Long fallbackProviderId;
        public Boolean vision;
        public Integer maxInputChars;
        public Boolean enabled;
        public LocalDateTime updatedAt;
    }

    @TableName("prompt_template")
    public static class PromptTemplate extends BaseEntity {
        public String sceneCode;
        public Integer version;
        public String systemPrompt;
        public String status;
        public Long createdBy;
    }

    @TableName("ai_call_log")
    public static class AiCallLog {
        @TableId(type = IdType.ASSIGN_ID)
        public Long id;
        public Long userId;
        public String scene;
        public Long providerId;
        public String model;
        public Integer promptTokens;
        public Integer completionTokens;
        public Integer latencyMs;
        public Boolean success;
        public String error;
        public LocalDateTime createdAt;
    }
}
