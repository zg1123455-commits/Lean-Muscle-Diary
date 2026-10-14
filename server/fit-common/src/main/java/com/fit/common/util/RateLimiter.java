package com.fit.common.util;

import com.fit.common.kv.KvStore;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** 固定窗口限流：key 在 windowSec 内最多 max 次（原子计数，Redis 时多实例共享） */
@Component
public class RateLimiter {
    private final KvStore kv;

    public RateLimiter(KvStore kv) {
        this.kv = kv;
    }

    /** @return 本次是否放行 */
    public boolean tryAcquire(String key, int max, int windowSec) {
        return kv.incr("rl:" + key, 1, Duration.ofSeconds(windowSec)) <= max;
    }

    public long count(String key) {
        String v = kv.get("rl:" + key);
        return v == null ? 0 : Long.parseLong(v);
    }
}
