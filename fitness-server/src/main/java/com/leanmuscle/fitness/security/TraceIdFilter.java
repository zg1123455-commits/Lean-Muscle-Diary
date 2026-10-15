package com.leanmuscle.fitness.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * 链路追踪 + 访问日志。客户端带 X-Trace-Id 时沿用（只接受安全字符），否则生成。
 * 访问日志只记方法、路径、状态码、耗时、用户 ID，不记请求体（避免健康数据进日志）。
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class TraceIdFilter extends OncePerRequestFilter {
    public static final String MDC_KEY = "traceId";
    private static final Pattern SAFE = Pattern.compile("[A-Za-z0-9-]{8,64}");
    private static final Logger ACCESS = LoggerFactory.getLogger("ACCESS");

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String tid = req.getHeader("X-Trace-Id");
        if (tid == null || !SAFE.matcher(tid).matches()) tid = UUID.randomUUID().toString().replace("-", "");
        MDC.put(MDC_KEY, tid);
        res.setHeader("X-Trace-Id", tid);
        long t0 = System.nanoTime();
        try {
            chain.doFilter(req, res);
        } finally {
            ACCESS.info("{} {} {} {}ms uid={}", req.getMethod(), req.getRequestURI(), res.getStatus(), (System.nanoTime() - t0) / 1_000_000, MDC.get("uid"));
            MDC.clear();
        }
    }
}
