package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.app.TokenVO;

/** 小程序登录：wx.login 的 code → openid → 建号 / 登录 → 发令牌 */
public interface AppAuthService {
    TokenVO login(String code, String ip);

    TokenVO refresh(String refreshToken);

    void logout(String sid, long uid);
}
