package com.leanmuscle.fitness.security;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.HashUtils;
import com.leanmuscle.fitness.common.util.IpUtils;
import com.leanmuscle.fitness.common.util.RateLimiter;
import com.leanmuscle.fitness.service.ConfigService;
import com.leanmuscle.fitness.service.PrivacyService;
import com.leanmuscle.fitness.service.TokenService;
import com.leanmuscle.fitness.service.UserService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.MDC;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * 小程序接口（/api/**）的统一安全关口，顺序：
 * IP 限流 → 令牌校验（Redis 会话）→ 签名校验（HMAC + 时间戳 + 随机数防重放）→ 账号状态 → 隐私同意 → 用户限流。
 * 签名：X-Sign = HMAC-SHA256(signKey, 方法\n路径\nX-Ts\nX-Nonce\nsha256(请求体))，上传文件时请求体按空计算。
 */
@Component
@Order(10)
@RequiredArgsConstructor
public class AppAuthFilter extends OncePerRequestFilter {
    /** 请求属性：当前会话 ID（退出登录用） */
    public static final String ATTR_SESSION_ID = "fitness.sid";
    /** 无需登录的接口（公告是公开内容，未登录也能看；动作库、食物库见 PUBLIC_PREFIX） */
    private static final Set<String> PUBLIC = Set.of("/api/auth/wx-login", "/api/auth/refresh", "/api/config/bootstrap", "/api/notices");
    /** 无需登录的路径前缀：动作库、食物库是公开资料，审核要求未登录也能体验 */
    private static final String PUBLIC_PREFIX = "/api/catalog/";
    /** 登录了但还没同意隐私时也能调的接口（同意、撤回、注销、退出） */
    private static final Set<String> NO_CONSENT = Set.of("/api/privacy/consents", "/api/privacy/consents/revoke", "/api/account/deletion", "/api/auth/logout");
    private static final int MAX_JSON = 64 * 1024;

    private final TokenService tokenService;
    private final UserService userService;
    private final PrivacyService privacyService;
    private final RateLimiter rateLimiter;
    private final ConfigService configService;

    /** 系统参数 rate.ip / rate.api = {"perMinute": N} */
    public record RateCfg(Integer perMinute) {}

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        try {
            String ip = IpUtils.of(req), path = req.getRequestURI();
            if (!rateLimiter.tryAcquire("ip:" + ip, perMinute("rate.ip", 300), 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
            if (PUBLIC.contains(path) || path.startsWith(PUBLIC_PREFIX)) {
                chain.doFilter(req, res);
                return;
            }
            TokenService.Session s = tokenService.verify(req.getHeader("Authorization"));

            // 读出请求体用于签名校验（文件上传不读，按空计算）
            boolean multipart = req.getContentType() != null && req.getContentType().startsWith(MediaType.MULTIPART_FORM_DATA_VALUE);
            HttpServletRequest next = req;
            byte[] body = new byte[0];
            if (!multipart) {
                if (req.getContentLengthLong() > MAX_JSON) throw BizException.of(ErrorCode.TOO_LARGE);
                body = req.getInputStream().readNBytes(MAX_JSON + 1);
                if (body.length > MAX_JSON) throw BizException.of(ErrorCode.TOO_LARGE);
                next = new CachedBodyRequestWrapper(req, body);
            }
            String ts = req.getHeader("X-Ts"), nonce = req.getHeader("X-Nonce"), sign = req.getHeader("X-Sign");
            tokenService.checkReplay(ts, nonce);
            String payload = req.getMethod() + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + HashUtils.sha256Hex(body);
            if (!HashUtils.safeEquals(HashUtils.hmacSha256Hex(s.signKey(), payload), sign)) throw BizException.of(ErrorCode.BAD_SIGNATURE);

            userService.requireActive(s.uid());
            UserContext.setUserId(s.uid());
            MDC.put("uid", String.valueOf(s.uid()));
            if (!NO_CONSENT.contains(path) && !privacyService.hasConsent(s.uid(), "basic")) throw BizException.of(ErrorCode.PRIVACY_REQUIRED);
            if (!rateLimiter.tryAcquire("u:" + s.uid(), perMinute("rate.api", 120), 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);

            req.setAttribute(ATTR_SESSION_ID, s.sid());
            chain.doFilter(next, res);
        } catch (BizException e) {
            FilterErrorWriter.write(res, e);
        } finally {
            UserContext.clear();
        }
    }

    private int perMinute(String key, int def) {
        RateCfg c = configService.get(key, RateCfg.class, null);
        return c == null || c.perMinute() == null ? def : c.perMinute();
    }
}
