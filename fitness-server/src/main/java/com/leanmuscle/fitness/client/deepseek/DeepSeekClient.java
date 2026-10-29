package com.leanmuscle.fitness.client.deepseek;

import com.fasterxml.jackson.databind.JsonNode;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.UrlSafetyUtils;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * DeepSeek 接口（OpenAI 兼容，POST {base}/chat/completions）。只允许 api.deepseek.com，只允许官方模型。
 * 图片按 {"type":"image_url","image_url":{"url":"data:image/jpeg;base64,..."}} 放在 user 消息里（deepseek-flash 支持）。
 * 思考模式默认关闭（thinking.disabled）：这些场景要的是快速、短的结构化回答；用户在小程序「AI 服务」里打开后才开启。
 * 思考模式下 temperature 不生效；思维链也占输出，所以放宽 max_tokens 和超时。
 * deepseek-flash 由 DeepSeek 指向当前的 V4.1 Flash。
 */
@Component
public class DeepSeekClient {
    public static final String HOST = "api.deepseek.com";
    public static final Set<String> MODELS = Set.of("deepseek-flash", "deepseek-v4-pro");
    /** 思考模式：给思维链额外留的输出 token、最短超时（要短于 nginx /api/ai/ 的 120 秒和小程序的 120 秒） */
    static final int THINK_EXTRA_TOKENS = 8192;
    static final int THINK_MIN_TIMEOUT_MS = 110_000;

    public record Reply(String text, int promptTokens, int completionTokens) {}

    /** 后台保存服务商 / 场景时校验：地址必须是 DeepSeek 官方、模型必须是官方模型 */
    public static void checkTarget(String baseUrl, String model) {
        URI u = UrlSafetyUtils.requireSafeUrl(baseUrl);
        if (!HOST.equalsIgnoreCase(u.getHost())) throw new BizException(ErrorCode.BAD_REQUEST, "只支持 DeepSeek（https://api.deepseek.com）");
        if (model != null && !model.isBlank() && !MODELS.contains(model)) throw new BizException(ErrorCode.BAD_REQUEST, "模型只能是 " + String.join(" / ", MODELS));
    }

    public Reply chat(String baseUrl, String apiKey, String model, List<Map<String, Object>> messages, double temperature, int maxTokens, int timeoutMs, boolean thinking) {
        checkTarget(baseUrl, model);
        if (thinking) timeoutMs = Math.max(timeoutMs, THINK_MIN_TIMEOUT_MS);
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Math.min(5000, timeoutMs));
        f.setReadTimeout(timeoutMs);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        if (!thinking) body.put("temperature", temperature);
        body.put("max_tokens", thinking ? maxTokens + THINK_EXTRA_TOKENS : maxTokens);
        body.put("thinking", Map.of("type", thinking ? "enabled" : "disabled"));
        body.put("stream", false);
        JsonNode j = RestClient.builder().requestFactory(f).build().post()
                .uri(baseUrl.replaceAll("/+$", "") + "/chat/completions")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + apiKey)
                .body(body).retrieve().body(JsonNode.class);
        if (j == null || !j.path("choices").isArray() || j.path("choices").isEmpty()) throw new IllegalStateException("返回格式不对");
        String text = j.path("choices").get(0).path("message").path("content").asText("");
        JsonNode u = j.path("usage");
        return new Reply(text, u.path("prompt_tokens").asInt(0), u.path("completion_tokens").asInt(0));
    }
}
