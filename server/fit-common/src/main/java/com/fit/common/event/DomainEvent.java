package com.fit.common.event;

import java.time.Instant;

/** 领域事件基类。模块之间需要知道「发生了什么」时发事件，不直接调用对方内部代码。 */
public abstract class DomainEvent {
    private final Instant at = Instant.now();

    public Instant at() {
        return at;
    }
}
