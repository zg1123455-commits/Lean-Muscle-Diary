package com.leanmuscle.fitness.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.util.IpUtils;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.entity.AdminAuditLog;
import com.leanmuscle.fitness.service.AuditLogService;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;
import java.util.Iterator;
import java.util.Map;
import java.util.regex.Pattern;

/** 后台操作留痕：成功、失败都记；参数里的 key / secret / password / token / otp 一律打码 */
@Aspect
@Component
@RequiredArgsConstructor
public class OperationLogAspect {
    private static final Pattern SECRET = Pattern.compile("(?i).*(key|secret|password|pwd|token|otp).*");
    private final AuditLogService auditLogService;

    @Around("@annotation(operationLog)")
    public Object around(ProceedingJoinPoint pjp, OperationLog operationLog) throws Throwable {
        boolean ok = false;
        try {
            Object r = pjp.proceed();
            ok = true;
            return r;
        } finally {
            record(pjp, operationLog, ok);
        }
    }

    private void record(ProceedingJoinPoint pjp, OperationLog operationLog, boolean ok) {
        AdminAuditLog l = new AdminAuditLog();
        Long id = UserContext.adminIdOrNull();
        l.setAdminId(id);
        l.setAction(operationLog.value());
        HttpServletRequest req = RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes s ? s.getRequest() : null;
        l.setTarget(req == null ? null : req.getMethod() + " " + req.getRequestURI());
        l.setIp(req == null ? null : IpUtils.of(req));
        l.setTraceId(MDC.get(TraceIdFilter.MDC_KEY));
        l.setSuccess(ok);
        l.setCreatedAt(LocalDateTime.now());
        StringBuilder sb = new StringBuilder();
        String[] names = ((MethodSignature) pjp.getSignature()).getParameterNames();
        Object[] args = pjp.getArgs();
        for (int i = 0; i < args.length; i++) {
            if (args[i] instanceof ServletRequest || args[i] instanceof ServletResponse) continue;
            sb.append(names[i]).append('=').append(mask(args[i])).append(' ');
        }
        l.setDetail(sb.length() > 2000 ? sb.substring(0, 2000) : sb.toString().trim());
        auditLogService.record(l);
    }

    private static String mask(Object o) {
        if (o == null) return "null";
        try {
            JsonNode n = JsonUtils.M.valueToTree(o);
            maskNode(n);
            return n.toString();
        } catch (Exception e) {
            return String.valueOf(o);
        }
    }

    private static void maskNode(JsonNode n) {
        if (n instanceof ObjectNode on) {
            for (Iterator<Map.Entry<String, JsonNode>> it = on.fields(); it.hasNext(); ) {
                Map.Entry<String, JsonNode> e = it.next();
                if (SECRET.matcher(e.getKey()).matches() && e.getValue().isTextual() && !e.getValue().asText().isEmpty()) on.put(e.getKey(), "***");
                else maskNode(e.getValue());
            }
        } else if (n != null && n.isArray()) n.forEach(OperationLogAspect::maskNode);
    }
}
