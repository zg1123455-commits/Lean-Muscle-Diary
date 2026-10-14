package com.fit.admin.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fit.admin.security.Perm;
import com.fit.common.data.PageResult;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.util.Json;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class AdminUserService {
    private final Mappers.AdminUserMapper users;
    private final Mappers.AdminRoleMapper roles;
    private final Mappers.AuditMapper audits;

    public AdminUserService(Mappers.AdminUserMapper users, Mappers.AdminRoleMapper roles, Mappers.AuditMapper audits) {
        this.users = users;
        this.roles = roles;
        this.audits = audits;
    }

    public record AdminView(long id, String username, String displayName, List<String> roles, boolean enabled, boolean totpEnabled, LocalDateTime lastLoginAt, String lastLoginIp) {}

    public record AdminReq(String username, String displayName, List<String> roles, Boolean enabled, String password) {}

    public record RoleView(String code, String name, List<String> permissions) {}

    public List<AdminView> list() {
        return users.selectList(new QueryWrapper<Entities.AdminUser>().orderByAsc("id")).stream()
                .map(u -> new AdminView(u.getId(), u.username, u.displayName, AdminAuthService.roleList(u.roleCodes), Boolean.TRUE.equals(u.enabled), u.totpSecretEnc != null, u.lastLoginAt, u.lastLoginIp)).toList();
    }

    public void create(AdminReq r) {
        if (r.username() == null || !r.username().matches("[a-zA-Z][a-zA-Z0-9_]{2,31}")) throw new BizException(ErrorCode.BAD_REQUEST, "账号 3–32 位字母数字");
        if (users.selectCount(new QueryWrapper<Entities.AdminUser>().eq("username", r.username())) > 0) throw new BizException(ErrorCode.CONFLICT, "账号已存在");
        AdminAuthService.checkStrength(r.password());
        Entities.AdminUser u = new Entities.AdminUser();
        u.username = r.username();
        u.displayName = r.displayName();
        u.roleCodes = joinRoles(r.roles());
        u.enabled = r.enabled() == null || r.enabled();
        u.passwordHash = AdminAuthService.hash(r.password());
        u.mustChangePwd = true;
        users.insert(u);
    }

    public void update(long id, AdminReq r, long operatorId) {
        Entities.AdminUser u = users.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (id == operatorId && Boolean.FALSE.equals(r.enabled())) throw new BizException(ErrorCode.BAD_REQUEST, "不能停用自己");
        if (r.displayName() != null) u.displayName = r.displayName();
        if (r.roles() != null) u.roleCodes = joinRoles(r.roles());
        if (r.enabled() != null) u.enabled = r.enabled();
        users.updateById(u);
    }

    public void resetPassword(long id, String password) {
        Entities.AdminUser u = users.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        AdminAuthService.checkStrength(password);
        u.passwordHash = AdminAuthService.hash(password);
        u.mustChangePwd = true;
        u.totpSecretEnc = null; // 重置密码同时清掉二次验证，由本人重新绑定
        users.updateById(u);
    }

    public List<RoleView> roles() {
        return roles.selectList(new QueryWrapper<Entities.AdminRole>().orderByAsc("code")).stream()
                .map(r -> new RoleView(r.code, r.name, r.permissions == null ? List.of() : Json.read(r.permissions, new TypeReference<List<String>>() {}))).toList();
    }

    public void saveRole(RoleView r) {
        if (r.code() == null || !r.code().matches("[a-z][a-z0-9_]{1,31}") || "super".equals(r.code())) throw new BizException(ErrorCode.BAD_REQUEST, "角色编码不合法");
        var known = Perm.catalog().keySet();
        if (r.permissions() == null || !known.containsAll(r.permissions())) throw new BizException(ErrorCode.BAD_REQUEST, "包含未知权限点");
        Entities.AdminRole e = roles.selectById(r.code());
        boolean exists = e != null;
        if (!exists) { e = new Entities.AdminRole(); e.code = r.code(); }
        e.name = r.name();
        e.permissions = Json.write(r.permissions());
        e.updatedAt = LocalDateTime.now();
        if (exists) roles.updateById(e); else roles.insert(e);
    }

    private String joinRoles(List<String> rs) {
        if (rs == null) return "";
        for (String r : rs) if (!"super".equals(r) && roles.selectById(r) == null) throw new BizException(ErrorCode.BAD_REQUEST, "角色不存在：" + r);
        return String.join(",", rs);
    }

    public PageResult<Entities.AuditLog> audits(int page, int size, Long adminId, String action) {
        QueryWrapper<Entities.AuditLog> q = new QueryWrapper<Entities.AuditLog>().orderByDesc("id");
        if (adminId != null) q.eq("admin_id", adminId);
        if (action != null && !action.isBlank()) q.like("action", action);
        Page<Entities.AuditLog> p = audits.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords());
    }
}
