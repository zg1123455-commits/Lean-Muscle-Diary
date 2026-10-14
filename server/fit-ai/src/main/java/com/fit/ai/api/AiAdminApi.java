package com.fit.ai.api;

import com.fit.common.data.PageResult;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** 后台：服务商、场景路由、提示词版本、调用日志 */
public interface AiAdminApi {
    List<Provider> providers();

    Provider saveProvider(ProviderReq req);

    /** 发一条测试消息，返回耗时和回复前 50 字 */
    String testProvider(long id);

    List<Scene> scenes();

    void saveScene(Scene s);

    List<Prompt> prompts(String scene);

    Prompt createPrompt(String scene, String systemPrompt, long operatorId);

    void publishPrompt(long promptId);

    PageResult<CallLog> logs(int page, int size, String scene, Long userId, Boolean success);

    Map<String, Object> todayStats();

    record Provider(long id, String name, String baseUrl, String apiKeyMasked, String defaultModel, boolean enabled, int timeoutMs, int pricePerMTokens, String remark) {}

    /** apiKey 为空表示不修改 */
    record ProviderReq(Long id, String name, String baseUrl, String apiKey, String defaultModel, boolean enabled, int timeoutMs, int pricePerMTokens, String remark) {}

    record Scene(String code, String name, Long providerId, String model, double temperature, int maxTokens, Long fallbackProviderId,
                 boolean vision, int maxInputChars, boolean enabled) {}

    record Prompt(long id, String scene, int version, String systemPrompt, String status, LocalDateTime createdAt) {}

    record CallLog(long id, Long userId, String scene, Long providerId, String model, int promptTokens, int completionTokens, int latencyMs,
                   boolean success, String error, LocalDateTime createdAt) {}
}
