package com.fit.config.internal;

import com.fit.common.kv.KvStore;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * 本地缓存 + Redis 广播失效：读配置不打数据库；任一实例修改后发布 cfg:changed，所有实例清本地缓存。
 * 另有 60 秒兜底过期，即使漏收广播也会自愈。
 */
@Component
public class ConfigCache {
    static final String CHANNEL = "cfg:changed";
    private static final long TTL_MS = 60_000;
    private final Map<String, Entry> local = new ConcurrentHashMap<>();
    private final KvStore kv;

    private record Entry(Object v, long at) {}

    public ConfigCache(KvStore kv) {
        this.kv = kv;
        kv.subscribe(CHANNEL, m -> evictAll());
    }

    @SuppressWarnings("unchecked")
    public <T> T get(String key, Supplier<T> loader) {
        Entry e = local.get(key);
        if (e != null && System.currentTimeMillis() - e.at < TTL_MS) return (T) e.v;
        T v = loader.get();
        local.put(key, new Entry(v, System.currentTimeMillis()));
        return v;
    }

    public void evictAll() {
        local.clear();
    }

    public void broadcast() {
        evictAll();
        kv.publish(CHANNEL, "1");
    }

}
