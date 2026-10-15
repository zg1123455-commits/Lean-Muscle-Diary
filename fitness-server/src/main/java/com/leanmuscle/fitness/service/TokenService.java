package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.app.TokenVO;

/**
 * 小程序登录会话。JWT 只做身份载体，有效性以 Redis 会话为准（可随时踢下线）：
 * sess:{sid} → {uid, signKey}；refresh:{sha256} → sid（刷新令牌只存哈希，每次刷新轮换）；usess:{uid} → set(sid)
 */
public interface TokenService {

    /** 校验通过后的会话 */
    record Session(long uid, String sid, String signKey) {}

    /** 登录成功后发放令牌和请求签名密钥 */
    TokenVO issue(long uid);

    /** 用刷新令牌换一对新令牌（刷新令牌一次性） */
    TokenVO refresh(String refreshToken);

    /** 校验 Authorization: Bearer xxx */
    Session verify(String bearer);

    void logout(String sid, long uid);

    /** 清空该用户全部会话（封禁时调用） */
    void kickAll(long uid);

    /** 防重放：时间戳在窗口内 + 随机数首次出现 */
    void checkReplay(String ts, String nonce);
}
