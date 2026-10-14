package com.fit.auth.internal;

import com.fit.common.crypto.Hash;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.security.CurrentUser;
import com.fit.common.util.Json;
import com.fit.common.util.RateLimiter;
import com.fit.common.web.ApiResult;
import com.fit.common.web.ClientIp;
import com.fit.config.api.ConfigApi;
import com.fit.privacy.api.PrivacyApi;
import com.fit.user.api.UserApi;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Set;

/**
 * 小程序接口（/api/**）的统一安全关口，顺序：
 * IP 限流 → 令牌校验（Redis 会话白名单）→ 签名校验（HMAC + 时间戳 + 随机数防重放）→ 账号状态 → 隐私同意 → 用户限流。
 */
@Component
@Order(10)
public class ApiAuthFilter extends OncePerRequestFilter {
    /** 无需登录的接口 */
    private static final Set<String> PUBLIC = Set.of("/api/auth/wx-login", "/api/auth/refresh", "/api/config/bootstrap");
    /** 登录了但还没同意隐私时也能调的接口（同意、撤回、注销、退出） */
    private static final Set<String> NO_CONSENT = Set.of("/api/privacy/consents", "/api/privacy/consents/revoke", "/api/account/deletion", "/api/auth/logout");
    private static final int MAX_JSON = 64 * 1024;

    private final SessionService sessions;
    private final UserApi users;
    private final PrivacyApi privacy;
    private final RateLimiter rate;
    private final ConfigApi config;

    public ApiAuthFilter(SessionService sessions, UserApi users, PrivacyApi privacy, RateLimiter rate, ConfigApi config) {
        this.sessions = sessions;
        this.users = users;
        this.privacy = privacy;
        this.rate = rate;
        this.config = config;
    }

    public record RateCfg(Integer perMinute) {}

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        try {
            String ip = ClientIp.of(req), path = req.getRequestURI();
            if (!rate.tryAcquire("ip:" + ip, perMinute("rate.ip", 300), 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
            if (PUBLIC.contains(path)) {
                chain.doFilter(req, res);
                return;
            }
            SessionService.Session s = sessions.verify(req.getHeader("Authorization"));

            boolean multipart = req.getContentType() != null && req.getContentType().startsWith(MediaType.MULTIPART_FORM_DATA_VALUE);
            HttpServletRequest next = req;
            byte[] body = new byte[0];
            if (!multipart) {
                if (req.getContentLengthLong() > MAX_JSON) throw BizException.of(ErrorCode.TOO_LARGE);
                body = req.getInputStream().readNBytes(MAX_JSON + 1);
                if (body.length > MAX_JSON) throw BizException.of(ErrorCode.TOO_LARGE);
                next = new CachedBodyRequest(req, body);
            }
            String ts = req.getHeader("X-Ts"), nonce = req.getHeader("X-Nonce"), sign = req.getHeader("X-Sign");
            sessions.checkReplay(ts, nonce);
            String payload = req.getMethod() + "\n" + path + "\n" + ts + "\n" + nonce + "\n" + Hash.sha256Hex(body);
            if (!Hash.safeEquals(Hash.hmacSha256Hex(s.signKey(), payload), sign)) throw BizException.of(ErrorCode.BAD_SIGNATURE);

            users.requireActive(s.uid());
            CurrentUser.setUser(s.uid());
            MDC.put("uid", String.valueOf(s.uid()));
            if (!NO_CONSENT.contains(path) && !privacy.hasConsent(s.uid(), "basic")) throw BizException.of(ErrorCode.PRIVACY_REQUIRED);
            if (!rate.tryAcquire("u:" + s.uid(), perMinute("rate.api", 120), 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);

            req.setAttribute("fit.sid", s.sid());
            chain.doFilter(next, res);
        } catch (BizException e) {
            write(res, e);
        } finally {
            CurrentUser.clear();
        }
    }

    private int perMinute(String key, int def) {
        RateCfg c = config.get(key, RateCfg.class, null);
        return c == null || c.perMinute() == null ? def : c.perMinute();
    }

    static void write(HttpServletResponse res, BizException e) throws IOException {
        int st = switch (e.code()) {
            case UNAUTHORIZED, TOKEN_EXPIRED -> 401;
            case TOO_MANY_REQUESTS -> 429;
            case TOO_LARGE -> 413;
            default -> 403;
        };
        res.setStatus(st);
        res.setContentType("application/json;charset=UTF-8");
        res.getOutputStream().write(Json.write(ApiResult.fail(e.code().code, e.getMessage())).getBytes(StandardCharsets.UTF_8));
    }
}
