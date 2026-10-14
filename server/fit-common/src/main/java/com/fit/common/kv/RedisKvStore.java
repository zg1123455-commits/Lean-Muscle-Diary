package com.fit.common.kv;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.function.Consumer;

@Component
@ConditionalOnProperty(name = "fit.kv", havingValue = "redis", matchIfMissing = true)
public class RedisKvStore implements KvStore {
    private static final DefaultRedisScript<Long> INCR = new DefaultRedisScript<>(
            "local n = redis.call('INCRBY', KEYS[1], ARGV[1]) if n == tonumber(ARGV[1]) and tonumber(ARGV[2]) > 0 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end return n", Long.class);
    private final StringRedisTemplate redis;
    private final RedisMessageListenerContainer listeners;

    public RedisKvStore(StringRedisTemplate redis, RedisConnectionFactory factory) {
        this.redis = redis;
        this.listeners = new RedisMessageListenerContainer();
        this.listeners.setConnectionFactory(factory);
        this.listeners.afterPropertiesSet();
        this.listeners.start();
    }

    @Override public String get(String k) { return redis.opsForValue().get(k); }
    @Override public void set(String k, String v, Duration ttl) { redis.opsForValue().set(k, v, ttl); }
    @Override public boolean setIfAbsent(String k, String v, Duration ttl) { return Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(k, v, ttl)); }
    @Override public String getAndDelete(String k) { return redis.opsForValue().getAndDelete(k); }
    @Override public void delete(String... ks) { redis.delete(Arrays.asList(ks)); }

    @Override
    public long incr(String k, long delta, Duration ttlOnCreate) {
        Long n = redis.execute(INCR, List.of(k), String.valueOf(delta), String.valueOf(ttlOnCreate == null ? 0 : ttlOnCreate.toMillis()));
        return n == null ? delta : n;
    }

    @Override public void expire(String k, Duration ttl) { redis.expire(k, ttl); }

    @Override
    public void hset(String k, Map<String, String> m, Duration ttl) {
        redis.opsForHash().putAll(k, m);
        if (ttl != null) redis.expire(k, ttl);
    }

    @Override public String hget(String k, String f) { Object v = redis.opsForHash().get(k, f); return v == null ? null : v.toString(); }

    @Override
    public Map<String, String> hgetAll(String k) {
        Map<String, String> m = new HashMap<>();
        redis.opsForHash().entries(k).forEach((a, b) -> m.put(a.toString(), b.toString()));
        return m;
    }

    @Override
    public void sadd(String k, String member, Duration ttl) {
        redis.opsForSet().add(k, member);
        if (ttl != null) redis.expire(k, ttl);
    }

    @Override public void srem(String k, String member) { redis.opsForSet().remove(k, member); }
    @Override public Set<String> smembers(String k) { Set<String> s = redis.opsForSet().members(k); return s == null ? Set.of() : s; }
    @Override public void publish(String ch, String msg) { redis.convertAndSend(ch, msg); }

    @Override
    public void subscribe(String ch, Consumer<String> h) {
        listeners.addMessageListener((msg, p) -> h.accept(new String(msg.getBody(), StandardCharsets.UTF_8)), new ChannelTopic(ch));
    }
}
