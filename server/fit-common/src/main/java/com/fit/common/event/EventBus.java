package com.fit.common.event;

/** 事件发布适配器：现在用 Spring 进程内事件；量大后换 RocketMQ / RabbitMQ 只改这一个实现。 */
public interface EventBus {
    void publish(DomainEvent event);
}
