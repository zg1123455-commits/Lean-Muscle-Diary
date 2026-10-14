package com.fit.admin.security;

import com.fit.admin.internal.AdminAuthService;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.security.CurrentUser;
import com.fit.common.util.Json;
import com.fit.common.util.RateLimiter;
import com.fit.common.web.ApiResult;
import com.fit.common.web.ClientIp;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** 后台接口 /admin/api/** 的身份校验；权限点由 PermInterceptor 按注解检查 */
@Component
@Order(11)
public class AdminAuthFilter extends OncePerRequestFilter {
    private final AdminAuthService auth;
    private final RateLimiter rate;

    public AdminAuthFilter(AdminAuthService auth, RateLimiter rate) {
        this.auth = auth;
        this.rate = rate;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/admin/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        try {
            String ip = ClientIp.of(req);
            if (!rate.tryAcquire("admip:" + ip, 600, 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
            if (!"/admin/api/auth/login".equals(req.getRequestURI())) {
                String h = req.getHeader("Authorization");
                long id = auth.verify(h != null && h.startsWith("Bearer ") ? h.substring(7) : null, ip);
                CurrentUser.setAdmin(id);
                MDC.put("adminId", String.valueOf(id));
            }
            res.setHeader("Cache-Control", "no-store");
            chain.doFilter(req, res);
        } catch (BizException e) {
            res.setStatus(e.code() == ErrorCode.UNAUTHORIZED ? 401 : e.code() == ErrorCode.TOO_MANY_REQUESTS ? 429 : 403);
            res.setContentType("application/json;charset=UTF-8");
            res.getOutputStream().write(Json.write(ApiResult.fail(e.code().code, e.getMessage())).getBytes(StandardCharsets.UTF_8));
        } finally {
            CurrentUser.clear();
        }
    }
}
