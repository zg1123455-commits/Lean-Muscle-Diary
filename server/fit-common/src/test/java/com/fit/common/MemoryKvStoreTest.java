package com.fit.common;

import com.fit.common.kv.MemoryKvStore;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

/** 内存版键值存储：与 Redis 版语义一致（过期、原子计数、只写一次、广播） */
class MemoryKvStoreTest {
    private final MemoryKvStore kv = new MemoryKvStore();

    @Test
    void ttlExpires() throws Exception {
        kv.set("a", "1", Duration.ofMillis(50));
        assertEquals("1", kv.get("a"));
        Thread.sleep(80);
        assertNull(kv.get("a"));
    }

    @Test
    void setIfAbsentOnlyOnceUntilExpired() throws Exception {
        assertTrue(kv.setIfAbsent("n", "1", Duration.ofMillis(50)));
        assertFalse(kv.setIfAbsent("n", "1", Duration.ofMillis(50)));
        Thread.sleep(80);
        assertTrue(kv.setIfAbsent("n", "1", Duration.ofMillis(50)));
    }

    @Test
    void incrIsAtomicAndTtlOnlyOnCreate() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        CountDownLatch done = new CountDownLatch(1000);
        for (int i = 0; i < 1000; i++) pool.submit(() -> { kv.incr("c", 1, Duration.ofMinutes(1)); done.countDown(); });
        done.await(5, TimeUnit.SECONDS);
        pool.shutdown();
        assertEquals("1000", kv.get("c"));
        assertEquals(999, kv.incr("c", -1, null));
    }

    @Test
    void getAndDeleteHashSetAndPubSub() {
        kv.set("r", "sid", Duration.ofMinutes(1));
        assertEquals("sid", kv.getAndDelete("r"));
        assertNull(kv.getAndDelete("r"));
        kv.hset("h", Map.of("uid", "7", "signKey", "k"), Duration.ofMinutes(1));
        assertEquals("k", kv.hget("h", "signKey"));
        assertEquals(2, kv.hgetAll("h").size());
        kv.sadd("s", "a", Duration.ofMinutes(1));
        kv.sadd("s", "b", null);
        kv.srem("s", "a");
        assertEquals(java.util.Set.of("b"), kv.smembers("s"));
        AtomicReference<String> got = new AtomicReference<>();
        kv.subscribe("ch", got::set);
        kv.publish("ch", "42");
        assertEquals("42", got.get());
    }
}
