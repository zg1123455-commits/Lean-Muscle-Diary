package com.fit.config.internal;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.limits.Limits;
import com.fit.common.util.Json;
import com.fit.config.api.ConfigApi;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ConfigService implements ConfigApi, Limits {
    private final SysConfigMapper mapper;
    private final ConfigCache cache;

    public ConfigService(SysConfigMapper mapper, ConfigCache cache) {
        this.mapper = mapper;
        this.cache = cache;
    }

    @Override
    public String get(String key) {
        return cache.get("cfg:" + key, () -> {
            SysConfig c = mapper.selectById(key);
            return c == null ? null : c.getCfgValue();
        });
    }

    @Override
    public <T> T get(String key, Class<T> type, T def) {
        String v = get(key);
        if (v == null || v.isBlank()) return def;
        try {
            return Json.read(v, type);
        } catch (Exception e) {
            return def;
        }
    }

    @Override
    public void set(String key, String jsonValue, String remark, long operatorId) {
        if (key == null || !key.matches("[a-z][a-zA-Z0-9_.]{1,63}")) throw new BizException(ErrorCode.BAD_REQUEST, "参数名不合法");
        try {
            Json.M.readTree(jsonValue);
        } catch (Exception e) {
            throw new BizException(ErrorCode.BAD_REQUEST, "值必须是合法 JSON");
        }
        SysConfig c = mapper.selectById(key);
        boolean exists = c != null;
        if (!exists) { c = new SysConfig(); c.setCfgKey(key); }
        c.setCfgValue(jsonValue);
        if (remark != null) c.setRemark(remark);
        c.setUpdatedBy(operatorId);
        c.setUpdatedAt(LocalDateTime.now());
        if (exists) mapper.updateById(c); else mapper.insert(c);
        cache.broadcast();
    }

    @Override
    public List<ConfigItem> list() {
        return mapper.selectList(null).stream()
                .map(c -> new ConfigItem(c.getCfgKey(), c.getCfgValue(), c.getRemark(), String.valueOf(c.getUpdatedAt()))).toList();
    }

    // ── 边界值：sys_config.limits = {"body.weight":{"min":20,"max":300}, "text.chat":{"maxLen":500}, ...}
    public record Rule(Double min, Double max, Double step, Integer maxLen, Long maxBytes) {}

    private Map<String, Rule> rules() {
        return cache.get("limits", () -> {
            String v = get("limits");
            if (v == null) return Map.<String, Rule>of();
            return Json.read(v, new TypeReference<LinkedHashMap<String, Rule>>() {});
        });
    }

    @Override
    public void checkNumber(String key, double value) {
        Rule r = rules().get(key);
        if (Double.isNaN(value) || Double.isInfinite(value)) throw new BizException(ErrorCode.OUT_OF_RANGE);
        if (r == null) return;
        if ((r.min() != null && value < r.min()) || (r.max() != null && value > r.max()))
            throw new BizException(ErrorCode.OUT_OF_RANGE, String.format("数值超出范围（%s–%s）", fmt(r.min()), fmt(r.max())));
    }

    @Override
    public void checkText(String key, String value) {
        if (value == null) return;
        Rule r = rules().get(key);
        int max = r != null && r.maxLen() != null ? r.maxLen() : 2000;
        if (value.codePointCount(0, value.length()) > max) throw new BizException(ErrorCode.TOO_LARGE, "内容太长，最多 " + max + " 字");
    }

    @Override
    public long max(String key, long def) {
        Rule r = rules().get(key);
        if (r == null) return def;
        if (r.maxBytes() != null) return r.maxBytes();
        if (r.max() != null) return r.max().longValue();
        return def;
    }

    @Override
    public Map<String, Object> publicLimits() {
        Map<String, Object> out = new LinkedHashMap<>();
        rules().forEach((k, r) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            if (r.min() != null) m.put("min", r.min());
            if (r.max() != null) m.put("max", r.max());
            if (r.step() != null) m.put("step", r.step());
            if (r.maxLen() != null) m.put("maxLen", r.maxLen());
            if (r.maxBytes() != null) m.put("maxBytes", r.maxBytes());
            out.put(k, m);
        });
        return out;
    }

    private static String fmt(Double d) {
        return d == null ? "" : (d == Math.floor(d) ? String.valueOf(d.longValue()) : String.valueOf(d));
    }
}
