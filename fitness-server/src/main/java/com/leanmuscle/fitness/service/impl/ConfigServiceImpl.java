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

    @Override
    public List<ConfigItemVO> list() {
        return sysConfigMapper.selectList(null).stream()
                .map(c -> new ConfigItemVO(c.getCfgKey(), c.getCfgValue(), c.getRemark(), String.valueOf(c.getUpdatedAt()))).toList();
    }
}
