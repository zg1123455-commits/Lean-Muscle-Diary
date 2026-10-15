package com.leanmuscle.fitness.common.util;

import com.leanmuscle.fitness.common.cache.KvStore;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** 固定窗口限流：key 在 windowSec 秒内最多 max 次（Redis 原子计数，多实例共享） */
@Component
@RequiredArgsConstructor
public class RateLimiter {
    private final KvStore kv;

    /** @return 本次是否放行 */
    public boolean tryAcquire(String key, int max, int windowSec) {
        return kv.incr("rl:" + key, 1, Duration.ofSeconds(windowSec)) <= max;
    }
}
