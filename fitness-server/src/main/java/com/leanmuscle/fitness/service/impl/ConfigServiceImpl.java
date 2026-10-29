package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.cache.LocalCache;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.entity.SysConfig;
import com.leanmuscle.fitness.mapper.SysConfigMapper;
import com.leanmuscle.fitness.service.ConfigService;
import com.leanmuscle.fitness.vo.admin.ConfigItemVO;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ConfigServiceImpl implements ConfigService {
    private final SysConfigMapper sysConfigMapper;
    private final LocalCache cache;

    public ConfigServiceImpl(SysConfigMapper sysConfigMapper, KvStore kv) {
        this.sysConfigMapper = sysConfigMapper;
        this.cache = new LocalCache(kv, "cfg:changed", 60_000);
    }

    @Override
    public String get(String key) {
        // Optional 包一层：数据库里没有的键也缓存（避免每次都查库）
        Optional<String> v = cache.get(key, () -> {
            SysConfig c = sysConfigMapper.selectById(key);
            return Optional.ofNullable(c == null ? null : c.getCfgValue());
        });
        return v.orElse(null);
    }

    @Override
    public <T> T get(String key, Class<T> type, T def) {
        String v = get(key);
        if (v == null || v.isBlank()) return def;
        try {
            return JsonUtils.read(v, type);
        } catch (Exception e) {
            return def;
        }
    }

    @Override
    public void set(String key, String jsonValue, String remark, long operatorId) {
        if (key == null || !key.matches("[a-z][a-zA-Z0-9_.]{1,63}")) throw new BizException(ErrorCode.BAD_REQUEST, "参数名不合法");
        try {
            JsonUtils.M.readTree(jsonValue);
        } catch (Exception e) {
            throw new BizException(ErrorCode.BAD_REQUEST, "值必须是合法 JSON");
        }
        checkRange(key, jsonValue);
        SysConfig c = sysConfigMapper.selectById(key);
        boolean exists = c != null;
        if (!exists) {
            c = new SysConfig();
            c.setCfgKey(key);
        }
        c.setCfgValue(jsonValue);
        if (remark != null) c.setRemark(remark);
        c.setUpdatedBy(operatorId);
        c.setUpdatedAt(LocalDateTime.now());
        if (exists) sysConfigMapper.updateById(c);
        else sysConfigMapper.insert(c);
        cache.invalidateAll();
    }

    /** 数值类参数的取值范围：填错时直接拒绝，而不是悄悄回落到默认值 */
    private static final Map<String, long[]> RANGES = Map.of(
            "ai.dailyFree", new long[]{1, 1000},
            "ai.dailyTokenCap", new long[]{10_000, 1_000_000_000L});

    private static void checkRange(String key, String jsonValue) {
        long[] r = RANGES.get(key);
        if (r == null) return;
        long v;
        try {
            v = Long.parseLong(jsonValue.strip());
        } catch (NumberFormatException e) {
            throw new BizException(ErrorCode.BAD_REQUEST, key + " 必须是整数");
        }
        if (v < r[0] || v > r[1]) throw new BizException(ErrorCode.OUT_OF_RANGE, key + " 范围 " + r[0] + "–" + r[1]);
    }

    @Override
    public List<ConfigItemVO> list() {
        return sysConfigMapper.selectList(null).stream()
                .map(c -> new ConfigItemVO(c.getCfgKey(), c.getCfgValue(), c.getRemark(), String.valueOf(c.getUpdatedAt()))).toList();
    }
}
