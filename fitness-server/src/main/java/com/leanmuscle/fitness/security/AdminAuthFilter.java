package com.leanmuscle.fitness.security;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.IpUtils;
import com.leanmuscle.fitness.common.util.RateLimiter;
import com.leanmuscle.fitness.service.AdminAuthService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.MDC;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** 后台接口（/admin/api/**）的身份校验；权限点由 AdminPermissionInterceptor 按 @RequirePermission 检查 */
@Component
@Order(11)
@RequiredArgsConstructor
public class AdminAuthFilter extends OncePerRequestFilter {
    private final AdminAuthService adminAuthService;
    private final RateLimiter rateLimiter;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/admin/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        try {
            String ip = IpUtils.of(req);
            if (!rateLimiter.tryAcquire("admip:" + ip, 600, 60)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
            if (!"/admin/api/auth/login".equals(req.getRequestURI())) {
                long id = adminAuthService.verify(bearerToken(req), ip);
                UserContext.setAdminId(id);
                MDC.put("adminId", String.valueOf(id));
            }
            chain.doFilter(req, res);
        } catch (BizException e) {
            FilterErrorWriter.write(res, e);
        } finally {
            UserContext.clear();
        }
    }

    /** Authorization: Bearer xxx 里的令牌，没有返回 null */
    public static String bearerToken(HttpServletRequest req) {
        String h = req.getHeader("Authorization");
        return h != null && h.startsWith("Bearer ") ? h.substring(7) : null;
    }
}
