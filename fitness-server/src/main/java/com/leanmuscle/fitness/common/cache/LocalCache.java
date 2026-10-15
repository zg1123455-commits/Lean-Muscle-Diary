package com.leanmuscle.fitness.common.cache;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * 进程内缓存 + Redis 广播失效：读配置不打数据库；任一实例修改后广播，所有实例清空本地缓存。
 * 另有过期时间兜底，即使漏收广播也会自愈。每个使用方用自己的频道（如 cfg:changed、ai:changed）。
 */
public class LocalCache {
    private record Entry(Object value, long at) {}

    private final Map<String, Entry> map = new ConcurrentHashMap<>();
    private final KvStore kv;
    private final String channel;
    private final long ttlMs;

    public LocalCache(KvStore kv, String channel, long ttlMs) {
        this.kv = kv;
        this.channel = channel;
        this.ttlMs = ttlMs;
        kv.subscribe(channel, msg -> map.clear());
    }

    /** 取缓存，没有或过期时调用 loader 加载（loader 返回 null 时不缓存） */
    @SuppressWarnings("unchecked")
    public <T> T get(String key, Supplier<T> loader) {
        Entry e = map.get(key);
        if (e != null && System.currentTimeMillis() - e.at < ttlMs) return (T) e.value;
        T v = loader.get();
        if (v != null) map.put(key, new Entry(v, System.currentTimeMillis()));
        return v;
    }

    /** 数据已修改：清空本机缓存并通知其他实例 */
    public void invalidateAll() {
        map.clear();
        kv.publish(channel, "1");
    }
}
