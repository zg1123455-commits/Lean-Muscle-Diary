package com.fit.app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fit.common.util.Json;
import com.fit.common.web.ApiResult;
import com.fit.config.api.ConfigApi;
import com.fit.config.api.FeatureApi;
import com.fit.privacy.api.PrivacyApi;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 小程序启动配置（公开接口，不含任何个人信息）：协议版本与地址、功能开关、边界值、免费 AI 次数、默认参数。
 * 放在组装层，是因为它要聚合多个模块的信息，而业务模块之间不应互相依赖。
 */
@RestController
public class BootstrapController {
    private final ConfigApi config;
    private final FeatureApi flags;
    private final PrivacyApi privacy;

    public BootstrapController(ConfigApi config, FeatureApi flags, PrivacyApi privacy) {
        this.config = config;
        this.flags = flags;
        this.privacy = privacy;
    }

    @GetMapping("/api/config/bootstrap")
    public ApiResult<Map<String, Object>> bootstrap() {
        PrivacyApi.Policy p = privacy.current();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("policyVersion", p.version());
        m.put("docs", Map.of("privacy", p.privacyUrl(), "terms", p.termsUrl()));
        m.put("features", flags.snapshot(null));
        m.put("limits", config.publicLimits());
        m.put("aiDailyFree", config.get("ai.dailyFree", Integer.class, 20));
        m.put("props", config.get("client.props", JsonNode.class, Json.M.createObjectNode()));
        m.put("fontUrl", config.get("client.fontUrl", String.class, ""));
        m.put("tipImages", config.get("client.tipImages", JsonNode.class, Json.M.createObjectNode()));
        return ApiResult.ok(m);
    }
}
