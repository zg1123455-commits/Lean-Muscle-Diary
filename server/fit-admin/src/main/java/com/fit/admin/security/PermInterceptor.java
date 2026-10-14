package com.fit.admin.security;

import com.fit.admin.internal.AdminAuthService;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.security.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** 按 @RequirePerm 检查权限点；后台控制器上没有标注的接口一律拒绝（默认拒绝） */
@Configuration
public class PermInterceptor implements HandlerInterceptor, WebMvcConfigurer {
    private final AdminAuthService auth;

    public PermInterceptor(AdminAuthService auth) {
        this.auth = auth;
    }

    @Override
    public void addInterceptors(InterceptorRegistry r) {
        r.addInterceptor(this).addPathPatterns("/admin/api/**").excludePathPatterns("/admin/api/auth/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (!(handler instanceof HandlerMethod hm)) return true;
        RequirePerm p = hm.getMethodAnnotation(RequirePerm.class);
        if (p == null) p = hm.getBeanType().getAnnotation(RequirePerm.class);
        if (p == null) throw BizException.of(ErrorCode.FORBIDDEN);
        Long id = CurrentUser.adminIdOrNull();
        if (id == null) throw BizException.of(ErrorCode.UNAUTHORIZED);
        AdminAuthService.Me me = auth.me(id);
        if (me.mustChangePwd()) throw new BizException(ErrorCode.FORBIDDEN, "请先修改初始密码");
        if (!me.perms().contains(p.value())) throw BizException.of(ErrorCode.FORBIDDEN);
        return true;
    }
}
