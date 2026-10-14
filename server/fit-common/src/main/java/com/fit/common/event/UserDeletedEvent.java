package com.fit.common.event;

/** 用户注销冷静期结束，各模块收到后删除该用户的数据。 */
public class UserDeletedEvent extends DomainEvent {
    private final long userId;

    public UserDeletedEvent(long userId) {
        this.userId = userId;
    }

    public long userId() {
        return userId;
    }
}
