package com.leanmuscle.fitness.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.service.*;
import com.leanmuscle.fitness.vo.admin.PrivacyPolicyVO;
import com.leanmuscle.fitness.vo.app.BootstrapVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class BootstrapServiceImpl implements BootstrapService {
    private final ConfigService configService;
    private final LimitService limitService;
    private final FeatureFlagService featureFlagService;
    private final PrivacyService privacyService;

    @Override
    public BootstrapVO bootstrap() {
        PrivacyPolicyVO p = privacyService.current();
        return new BootstrapVO(
                p.getVersion(),
                Map.of("privacy", p.getPrivacyUrl(), "terms", p.getTermsUrl()),
                featureFlagService.snapshot(null),
                limitService.publicLimits(),
                configService.get("ai.dailyFree", Integer.class, 20),
                configService.get("client.props", JsonNode.class, JsonUtils.M.createObjectNode()),
                configService.get("client.fontUrl", String.class, ""),
                configService.get("client.tipImages", JsonNode.class, JsonUtils.M.createObjectNode()),
                configService.get("client.share", JsonNode.class, JsonUtils.M.createObjectNode()));
    }
}
