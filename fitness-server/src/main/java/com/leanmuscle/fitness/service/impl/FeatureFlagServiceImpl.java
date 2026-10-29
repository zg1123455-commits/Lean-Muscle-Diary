package com.leanmuscle.fitness.service.impl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.cache.LocalCache;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.dto.admin.FeatureFlagDTO;
import com.leanmuscle.fitness.entity.FeatureFlag;
import com.leanmuscle.fitness.mapper.FeatureFlagMapper;
import com.leanmuscle.fitness.service.FeatureFlagService;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class FeatureFlagServiceImpl implements FeatureFlagService {
    private final FeatureFlagMapper featureFlagMapper;
    private final LocalCache cache;

    public FeatureFlagServiceImpl(FeatureFlagMapper featureFlagMapper, KvStore kv) {
        this.featureFlagMapper = featureFlagMapper;
        this.cache = new LocalCache(kv, "flag:changed", 60_000);
    }

    private Map<String, FeatureFlagDTO> allFlags() {
        return cache.get("flags", () -> {
            Map<String, FeatureFlagDTO> m = new LinkedHashMap<>();
            for (FeatureFlag f : featureFlagMapper.selectList(null)) m.put(f.getCode(), toDTO(f));
            return m;
        });
    }

    @Override
    public boolean isEnabled(String code, Long userId) {
        FeatureFlagDTO f = allFlags().get(code);
        if (f == null) return true; // 没登记的功能默认开
        if (!f.isEnabled()) return false;
        if (userId != null && f.getWhitelist().contains(userId)) return true;
        if (f.getRolloutPercent() >= 100) return true;
        if (userId == null) return false;
        int bucket = Math.floorMod((code + ":" + userId).hashCode(), 100); // 同一用户对同一功能的分桶结果稳定
        return bucket < f.getRolloutPercent();
    }

    @Override
    public Map<String, Boolean> snapshot(Long userId) {
        Map<String, Boolean> m = new LinkedHashMap<>();
        allFlags().keySet().forEach(k -> m.put(k, isEnabled(k, userId)));
        return m;
    }

    @Override
    public List<FeatureFlagDTO> list() {
        return List.copyOf(allFlags().values());
    }

    @Override
    public void save(FeatureFlagDTO dto, long operatorId) {
        if (dto.getCode() == null || !dto.getCode().matches("[a-z][a-zA-Z0-9_]{1,31}")) throw new BizException(ErrorCode.BAD_REQUEST, "开关编码不合法");
        if (dto.getRolloutPercent() < 0 || dto.getRolloutPercent() > 100) throw new BizException(ErrorCode.OUT_OF_RANGE, "灰度比例 0–100");
        FeatureFlag f = featureFlagMapper.selectById(dto.getCode());
        boolean exists = f != null;
        if (!exists) {
            f = new FeatureFlag();
            f.setCode(dto.getCode());
        }
        f.setName(dto.getName());
        f.setEnabled(dto.isEnabled());
        f.setRolloutPercent(dto.getRolloutPercent());
        f.setWhitelist(JsonUtils.write(dto.getWhitelist() == null ? List.of() : dto.getWhitelist()));
        f.setRemark(dto.getRemark());
        f.setUpdatedBy(operatorId);
        f.setUpdatedAt(LocalDateTime.now());
        if (exists) featureFlagMapper.updateById(f);
        else featureFlagMapper.insert(f);
        cache.invalidateAll();
    }

    private static FeatureFlagDTO toDTO(FeatureFlag f) {
        List<Long> wl = f.getWhitelist() == null || f.getWhitelist().isBlank() ? List.of() : JsonUtils.read(f.getWhitelist(), new TypeReference<List<Long>>() {});
        return new FeatureFlagDTO(f.getCode(), f.getName(), Boolean.TRUE.equals(f.getEnabled()), f.getRolloutPercent() == null ? 100 : f.getRolloutPercent(), wl, f.getRemark());
    }
}
