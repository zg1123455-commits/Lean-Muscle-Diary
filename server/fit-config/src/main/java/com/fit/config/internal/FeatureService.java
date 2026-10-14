package com.fit.config.internal;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.util.Json;
import com.fit.config.api.FeatureApi;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class FeatureService implements FeatureApi {
    private final FeatureFlagMapper mapper;
    private final ConfigCache cache;

    public FeatureService(FeatureFlagMapper mapper, ConfigCache cache) {
        this.mapper = mapper;
        this.cache = cache;
    }

    private Map<String, Flag> all() {
        return cache.get("flags", () -> {
            Map<String, Flag> m = new LinkedHashMap<>();
            for (FeatureFlag f : mapper.selectList(null)) m.put(f.getCode(), toFlag(f));
            return m;
        });
    }

    private static Flag toFlag(FeatureFlag f) {
        List<Long> wl = f.getWhitelist() == null || f.getWhitelist().isBlank() ? List.of() : Json.read(f.getWhitelist(), new TypeReference<List<Long>>() {});
        return new Flag(f.getCode(), f.getName(), Boolean.TRUE.equals(f.getEnabled()), f.getRolloutPercent() == null ? 100 : f.getRolloutPercent(), wl, f.getRemark());
    }

    @Override
    public boolean enabled(String code, Long userId) {
        Flag f = all().get(code);
        if (f == null) return true; // 没登记的功能默认开
        if (!f.enabled()) return false;
        if (userId != null && f.whitelist().contains(userId)) return true;
        if (f.rolloutPercent() >= 100) return true;
        if (userId == null) return false;
        // 同一用户对同一功能的分桶结果稳定
        int bucket = Math.floorMod((code + ":" + userId).hashCode(), 100);
        return bucket < f.rolloutPercent();
    }

    @Override
    public Map<String, Boolean> snapshot(Long userId) {
        Map<String, Boolean> m = new LinkedHashMap<>();
        all().keySet().forEach(k -> m.put(k, enabled(k, userId)));
        return m;
    }

    @Override
    public List<Flag> list() {
        return List.copyOf(all().values());
    }

    @Override
    public void save(Flag flag, long operatorId) {
        if (flag.code() == null || !flag.code().matches("[a-z][a-zA-Z0-9_]{1,31}")) throw new BizException(ErrorCode.BAD_REQUEST, "开关编码不合法");
        if (flag.rolloutPercent() < 0 || flag.rolloutPercent() > 100) throw new BizException(ErrorCode.OUT_OF_RANGE, "灰度比例 0–100");
        FeatureFlag f = mapper.selectById(flag.code());
        boolean exists = f != null;
        if (!exists) { f = new FeatureFlag(); f.setCode(flag.code()); }
        f.setName(flag.name());
        f.setEnabled(flag.enabled());
        f.setRolloutPercent(flag.rolloutPercent());
        f.setWhitelist(Json.write(flag.whitelist() == null ? List.of() : flag.whitelist()));
        f.setRemark(flag.remark());
        f.setUpdatedBy(operatorId);
        f.setUpdatedAt(LocalDateTime.now());
        if (exists) mapper.updateById(f); else mapper.insert(f);
        cache.broadcast();
    }
}
