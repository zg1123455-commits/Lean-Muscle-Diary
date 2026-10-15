package com.leanmuscle.fitness.security;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.service.AdminAuthService;
import com.leanmuscle.fitness.vo.admin.AdminProfileVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

/** 按 @RequirePermission 检查权限点；后台接口没有标注的一律拒绝（默认拒绝）；还没改初始密码的不能做任何操作 */
@Component
@RequiredArgsConstructor
public class AdminPermissionInterceptor implements HandlerInterceptor {
    private final AdminAuthService adminAuthService;

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (!(handler instanceof HandlerMethod hm)) return true;
        RequirePermission p = hm.getMethodAnnotation(RequirePermission.class);
        if (p == null) p = hm.getBeanType().getAnnotation(RequirePermission.class);
        if (p == null) throw BizException.of(ErrorCode.FORBIDDEN);
        AdminProfileVO me = adminAuthService.getProfile(UserContext.adminId());
        if (me.isMustChangePwd()) throw new BizException(ErrorCode.FORBIDDEN, "请先修改初始密码");
        if (!me.getPerms().contains(p.value())) throw BizException.of(ErrorCode.FORBIDDEN);
        return true;
    }
}
