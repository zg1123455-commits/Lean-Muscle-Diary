package com.fit.auth.web;

import com.fit.auth.internal.SessionService;
import com.fit.common.security.CurrentUser;
import com.fit.common.util.RateLimiter;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.web.ApiResult;
import com.fit.common.web.ClientIp;
import com.fit.user.api.UserApi;
import com.fit.wx.api.WxApi;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final WxApi wx;
    private final UserApi users;
    private final SessionService sessions;
    private final RateLimiter rate;

    public AuthController(WxApi wx, UserApi users, SessionService sessions, RateLimiter rate) {
        this.wx = wx;
        this.users = users;
        this.sessions = sessions;
        this.rate = rate;
    }

    public record LoginReq(@NotBlank @Size(max = 128) String code) {}

    public record RefreshReq(@NotBlank @Size(max = 128) String refreshToken) {}

    /** 微信登录：code 换 openid → 建号 / 登录 → 发令牌和签名密钥 */
    @PostMapping("/wx-login")
    public ApiResult<SessionService.Issued> login(@RequestBody @Valid LoginReq req, HttpServletRequest http) {
        if (!rate.tryAcquire("login:" + ClientIp.of(http), 20, 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
        WxApi.Session s = wx.code2Session(req.code());
        UserApi.UserInfo u = users.loginByOpenid(s.openid(), s.unionid());
        return ApiResult.ok(sessions.issue(u.id()));
    }

    @PostMapping("/refresh")
    public ApiResult<SessionService.Issued> refresh(@RequestBody @Valid RefreshReq req) {
        return ApiResult.ok(sessions.refresh(req.refreshToken()));
    }

    @PostMapping("/logout")
    public ApiResult<Void> logout(HttpServletRequest http) {
        sessions.logout((String) http.getAttribute("fit.sid"), CurrentUser.userId());
        return ApiResult.ok();
    }
}
