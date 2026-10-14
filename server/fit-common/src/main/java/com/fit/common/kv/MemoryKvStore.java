package com.fit.common.kv;

import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;

/**
 * 进程内实现：语义与 Redis 实现一致（过期、原子计数、广播）。
 * 只能单实例部署——多实例时各自的计数、会话互不相通。重启后会话失效，小程序会自动重新登录。
 */
@Component
@ConditionalOnProperty(name = "fit.kv", havingValue = "memory")
public class MemoryKvStore implements KvStore {
    private static final Logger log = LoggerFactory.getLogger(MemoryKvStore.class);
    private static final int MAX_KEYS = 500_000;

    private static final class Entry {
        final Object v;
        volatile long expireAt;

        Entry(Object v, long expireAt) {
            this.v = v;
            this.expireAt = expireAt;
        }

        boolean dead(long now) {
            return expireAt > 0 && now >= expireAt;
        }
    }

    private final ConcurrentHashMap<String, Entry> m = new ConcurrentHashMap<>();
    private final Map<String, List<Consumer<String>>> subs = new ConcurrentHashMap<>();
    private final ScheduledExecutorService sweeper = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "kv-sweeper");
        t.setDaemon(true);
        return t;
    });

    public MemoryKvStore() {
        log.warn("键值存储使用进程内实现（fit.kv=memory），只能单实例部署");
        sweeper.scheduleWithFixedDelay(this::sweep, 30, 30, TimeUnit.SECONDS);
    }

    @PreDestroy
    void stop() {
        sweeper.shutdownNow();
    }

    void sweep() {
        long now = System.currentTimeMillis();
        m.entrySet().removeIf(e -> e.getValue().dead(now));
    }

    private static long at(Duration ttl) {
        return ttl == null || ttl.isZero() || ttl.isNegative() ? 0 : System.currentTimeMillis() + ttl.toMillis();
    }

    private Entry live(String k) {
        Entry e = m.get(k);
        if (e == null) return null;
        if (e.dead(System.currentTimeMillis())) {
            m.remove(k, e);
            return null;
        }
        return e;
    }

    private void guard() {
        if (m.size() > MAX_KEYS) { sweep(); if (m.size() > MAX_KEYS) throw new IllegalStateException("内存键值存储已满"); }
    }

    @Override public String get(String k) { Entry e = live(k); return e != null && e.v instanceof String s ? s : null; }

    @Override public void set(String k, String v, Duration ttl) { guard(); m.put(k, new Entry(v, at(ttl))); }

    @Override
    public boolean setIfAbsent(String k, String v, Duration ttl) {
        guard();
        long now = System.currentTimeMillis();
        Entry fresh = new Entry(v, at(ttl));
        Entry prev = m.compute(k, (key, old) -> old == null || old.dead(now) ? fresh : old);
        return prev == fresh;
    }

    @Override public String getAndDelete(String k) { Entry e = m.remove(k); return e == null || e.dead(System.currentTimeMillis()) || !(e.v instanceof String s) ? null : s; }

    @Override public void delete(String... ks) { for (String k : ks) m.remove(k); }

    @Override
    public long incr(String k, long delta, Duration ttlOnCreate) {
        guard();
        long now = System.currentTimeMillis();
        Entry r = m.compute(k, (key, old) -> {
            if (old == null || old.dead(now)) return new Entry(String.valueOf(delta), delta != 0 ? at(ttlOnCreate) : 0);
            return new Entry(String.valueOf(Long.parseLong((String) old.v) + delta), old.expireAt);
        });
        return Long.parseLong((String) r.v);
    }

    @Override public void expire(String k, Duration ttl) { Entry e = live(k); if (e != null) e.expireAt = at(ttl); }

    @Override
    @SuppressWarnings("unchecked")
    public void hset(String k, Map<String, String> fields, Duration ttl) {
        guard();
        long now = System.currentTimeMillis();
        m.compute(k, (key, old) -> {
            Map<String, String> h = old == null || old.dead(now) || !(old.v instanceof Map) ? new ConcurrentHashMap<>() : (Map<String, String>) old.v;
            h.putAll(fields);
            return new Entry(h, ttl == null ? (old == null ? 0 : old.expireAt) : at(ttl));
        });
    }

    @Override
    @SuppressWarnings("unchecked")
    public String hget(String k, String f) { Entry e = live(k); return e != null && e.v instanceof Map ? ((Map<String, String>) e.v).get(f) : null; }

    @Override
    @SuppressWarnings("unchecked")
    public Map<String, String> hgetAll(String k) { Entry e = live(k); return e != null && e.v instanceof Map ? new HashMap<>((Map<String, String>) e.v) : Map.of(); }

    @Override
    @SuppressWarnings("unchecked")
    public void sadd(String k, String member, Duration ttl) {
        guard();
        long now = System.currentTimeMillis();
        m.compute(k, (key, old) -> {
            Set<String> s = old == null || old.dead(now) || !(old.v instanceof Set) ? ConcurrentHashMap.newKeySet() : (Set<String>) old.v;
            s.add(member);
            return new Entry(s, ttl == null ? (old == null ? 0 : old.expireAt) : at(ttl));
        });
    }

    @Override
    @SuppressWarnings("unchecked")
    public void srem(String k, String member) { Entry e = live(k); if (e != null && e.v instanceof Set) ((Set<String>) e.v).remove(member); }

    @Override
    @SuppressWarnings("unchecked")
    public Set<String> smembers(String k) { Entry e = live(k); return e != null && e.v instanceof Set ? new HashSet<>((Set<String>) e.v) : Set.of(); }

    @Override
    public void publish(String ch, String msg) {
        subs.getOrDefault(ch, List.of()).forEach(h -> {
            try { h.accept(msg); } catch (Exception e) { log.warn("广播处理出错 {}", ch, e); }
        });
    }

    @Override public void subscribe(String ch, Consumer<String> h) { subs.computeIfAbsent(ch, c -> new CopyOnWriteArrayList<>()).add(h); }
}
