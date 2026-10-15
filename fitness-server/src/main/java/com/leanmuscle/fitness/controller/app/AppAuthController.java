package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.common.util.IpUtils;
import com.leanmuscle.fitness.dto.app.RefreshTokenDTO;
import com.leanmuscle.fitness.dto.app.WxLoginDTO;
import com.leanmuscle.fitness.security.AppAuthFilter;
import com.leanmuscle.fitness.service.AppAuthService;
import com.leanmuscle.fitness.vo.app.TokenVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：登录、刷新令牌、退出 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AppAuthController {
    private final AppAuthService appAuthService;

    /** 微信登录：code 换 openid → 建号 / 登录 → 发令牌和签名密钥 */
    @PostMapping("/wx-login")
    public Result<TokenVO> login(@RequestBody @Valid WxLoginDTO dto, HttpServletRequest request) {
        return Result.ok(appAuthService.login(dto.getCode(), IpUtils.of(request)));
    }

    @PostMapping("/refresh")
    public Result<TokenVO> refresh(@RequestBody @Valid RefreshTokenDTO dto) {
        return Result.ok(appAuthService.refresh(dto.getRefreshToken()));
    }

    @PostMapping("/logout")
    public Result<Void> logout(HttpServletRequest request) {
        appAuthService.logout((String) request.getAttribute(AppAuthFilter.ATTR_SESSION_ID), UserContext.userId());
        return Result.ok();
    }
}
