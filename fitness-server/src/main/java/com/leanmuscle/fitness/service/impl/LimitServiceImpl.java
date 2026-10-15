package com.leanmuscle.fitness.service.impl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.service.ConfigService;
import com.leanmuscle.fitness.service.LimitService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class LimitServiceImpl implements LimitService {
    /** 一条规则：数值范围 / 步进 / 文本长度 / 文件大小，没配的为 null */
    public record Rule(Double min, Double max, Double step, Integer maxLen, Long maxBytes) {}

    private final ConfigService configService;
    /** 解析结果缓存：系统参数 limits 的原文没变就复用 */
    private volatile String lastRaw;
    private volatile Map<String, Rule> lastRules = Map.of();

    private Map<String, Rule> rules() {
        String raw = configService.get("limits");
        if (Objects.equals(raw, lastRaw)) return lastRules;
        Map<String, Rule> r = raw == null ? Map.of() : JsonUtils.read(raw, new TypeReference<LinkedHashMap<String, Rule>>() {});
        lastRules = r;
        lastRaw = raw;
        return r;
    }

    @Override
    public void checkNumber(String key, double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) throw BizException.of(ErrorCode.OUT_OF_RANGE);
        Rule r = rules().get(key);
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
