package com.fit.common.kv;

import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;

/**
 * 键值存储抽象（会话、限流、防重放、计数、缓存广播都走这里）。
 * fit.kv=redis：Redis 实现，可多实例部署；fit.kv=memory：进程内实现，只能单实例（微信云托管初期用）。
 */
public interface KvStore {
    String get(String key);

    void set(String key, String value, Duration ttl);

    /** 不存在才写入，返回是否写入成功（分布式锁、随机数去重） */
    boolean setIfAbsent(String key, String value, Duration ttl);

    String getAndDelete(String key);

    void delete(String... keys);

    /** 原子加减；键是新建的（结果等于 delta）时设置过期时间 */
    long incr(String key, long delta, Duration ttlOnCreate);

    void expire(String key, Duration ttl);

    void hset(String key, Map<String, String> fields, Duration ttl);

    String hget(String key, String field);

    Map<String, String> hgetAll(String key);

    void sadd(String key, String member, Duration ttl);

    void srem(String key, String member);

    Set<String> smembers(String key);

    /** 广播（多实例缓存失效、踢下线）；内存实现只在本进程内分发 */
    void publish(String channel, String message);

    void subscribe(String channel, Consumer<String> handler);
}
