package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.client.wechat.WeChatClient;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.RateLimiter;
import com.leanmuscle.fitness.service.AppAuthService;
import com.leanmuscle.fitness.service.TokenService;
import com.leanmuscle.fitness.service.UserService;
import com.leanmuscle.fitness.vo.app.TokenVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AppAuthServiceImpl implements AppAuthService {
    private final WeChatClient weChatClient;
    private final UserService userService;
    private final TokenService tokenService;
    private final RateLimiter rateLimiter;

    @Override
    public TokenVO login(String code, String ip) {
        if (!rateLimiter.tryAcquire("login:" + ip, 20, 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
        WeChatClient.Session s = weChatClient.code2Session(code);
        long uid = userService.loginByOpenid(s.openid(), s.unionid());
        return tokenService.issue(uid);
    }

    @Override
    public TokenVO refresh(String refreshToken) {
        return tokenService.refresh(refreshToken);
    }

    @Override
    public void logout(String sid, long uid) {
        tokenService.logout(sid, uid);
    }
}
