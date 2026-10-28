package com.leanmuscle.fitness.service;

/**
 * AI 用的「本人记录」：按登录用户 ID 从数据库读他自己的训练、饮食、身体数据，整理成给模型看的文字。
 * 只接受服务端从 Token 解析出的 userId，不接受客户端传来的用户标识，所以只能读到本人的数据。
 */
public interface AiUserDataService {
    /** 该场景需要记录时返回整理好的文字；不需要或没有记录时返回 null */
    String contextFor(long userId, String sceneCode);
}
