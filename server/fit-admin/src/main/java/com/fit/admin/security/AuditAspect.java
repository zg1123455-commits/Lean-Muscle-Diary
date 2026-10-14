package com.fit.admin.security;

import com.fit.admin.internal.Entities;
import com.fit.admin.internal.Mappers;
import com.fit.common.security.CurrentUser;
import com.fit.common.util.Json;
import com.fit.common.web.ClientIp;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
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

/** 后台写操作留痕：成功、失败都记；参数里的 key / secret / password 一律打码 */
@Aspect
@Component
public class AuditAspect {
    private static final Pattern SECRET = Pattern.compile("(?i).*(key|secret|password|pwd|token|otp).*");
    private final Mappers.AuditMapper audits;
    private final Mappers.AdminUserMapper admins;

    public AuditAspect(Mappers.AuditMapper audits, Mappers.AdminUserMapper admins) {
        this.audits = audits;
        this.admins = admins;
    }

    @Around("@annotation(audit)")
    public Object around(ProceedingJoinPoint pjp, Audit audit) throws Throwable {
        boolean ok = false;
        try {
            Object r = pjp.proceed();
            ok = true;
            return r;
        } finally {
            write(pjp, audit, ok);
        }
    }

    private void write(ProceedingJoinPoint pjp, Audit audit, boolean ok) {
        Entities.AuditLog l = new Entities.AuditLog();
        Long id = CurrentUser.adminIdOrNull();
        l.adminId = id;
        if (id != null) { var a = admins.selectById(id); l.adminName = a == null ? null : a.username; }
        l.action = audit.value();
        HttpServletRequest req = RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes s ? s.getRequest() : null;
        l.target = req == null ? null : req.getMethod() + " " + req.getRequestURI();
        l.ip = req == null ? null : ClientIp.of(req);
        l.traceId = MDC.get("traceId");
        l.success = ok;
        l.createdAt = LocalDateTime.now();
        StringBuilder sb = new StringBuilder();
        String[] names = ((MethodSignature) pjp.getSignature()).getParameterNames();
        Object[] args = pjp.getArgs();
        for (int i = 0; i < args.length; i++) {
            if (args[i] instanceof jakarta.servlet.ServletRequest || args[i] instanceof jakarta.servlet.ServletResponse) continue;
            sb.append(names[i]).append('=').append(mask(args[i])).append(' ');
        }
        l.detail = sb.length() > 2000 ? sb.substring(0, 2000) : sb.toString().trim();
        audits.insert(l);
    }

    private static String mask(Object o) {
        if (o == null) return "null";
        try {
            JsonNode n = Json.M.valueToTree(o);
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
        } else if (n != null && n.isArray()) n.forEach(AuditAspect::maskNode);
    }
}
