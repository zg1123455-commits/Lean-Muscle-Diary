package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.leanmuscle.fitness.common.constant.AdminPermission;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.common.util.PasswordUtils;
import com.leanmuscle.fitness.dto.admin.AdminAccountDTO;
import com.leanmuscle.fitness.dto.admin.RoleDTO;
import com.leanmuscle.fitness.entity.AdminRole;
import com.leanmuscle.fitness.entity.AdminUser;
import com.leanmuscle.fitness.mapper.AdminRoleMapper;
import com.leanmuscle.fitness.mapper.AdminUserMapper;
import com.leanmuscle.fitness.service.AdminAccountService;
import com.leanmuscle.fitness.vo.admin.AdminAccountVO;
import com.leanmuscle.fitness.vo.admin.RoleListVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminAccountServiceImpl implements AdminAccountService {
    private final AdminUserMapper adminUserMapper;
    private final AdminRoleMapper adminRoleMapper;

    @Override
    public List<AdminAccountVO> list() {
        return adminUserMapper.selectList(new LambdaQueryWrapper<AdminUser>().orderByAsc(AdminUser::getId)).stream()
                .map(u -> new AdminAccountVO(u.getId(), u.getUsername(), u.getDisplayName(), AdminAuthServiceImpl.roleList(u.getRoleCodes()),
                        Boolean.TRUE.equals(u.getEnabled()), u.getTotpSecretEnc() != null, u.getLastLoginAt(), u.getLastLoginIp())).toList();
    }

    @Override
    public void create(AdminAccountDTO dto) {
        if (dto.getUsername() == null || !dto.getUsername().matches("[a-zA-Z][a-zA-Z0-9_]{2,31}")) throw new BizException(ErrorCode.BAD_REQUEST, "账号 3–32 位字母数字");
        if (adminUserMapper.selectCount(new LambdaQueryWrapper<AdminUser>().eq(AdminUser::getUsername, dto.getUsername())) > 0) throw new BizException(ErrorCode.CONFLICT, "账号已存在");
        PasswordUtils.checkStrength(dto.getPassword());
        AdminUser u = new AdminUser();
        u.setUsername(dto.getUsername());
        u.setDisplayName(dto.getDisplayName());
        u.setRoleCodes(joinRoles(dto.getRoles()));
        u.setEnabled(dto.getEnabled() == null || dto.getEnabled());
        u.setPasswordHash(PasswordUtils.hash(dto.getPassword()));
        u.setMustChangePwd(true);
        adminUserMapper.insert(u);
    }

    @Override
    public void update(long id, AdminAccountDTO dto, long operatorId) {
        AdminUser u = adminUserMapper.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (id == operatorId && Boolean.FALSE.equals(dto.getEnabled())) throw new BizException(ErrorCode.BAD_REQUEST, "不能停用自己");
        if (dto.getDisplayName() != null) u.setDisplayName(dto.getDisplayName());
        if (dto.getRoles() != null) u.setRoleCodes(joinRoles(dto.getRoles()));
        if (dto.getEnabled() != null) u.setEnabled(dto.getEnabled());
        adminUserMapper.updateById(u);
    }

    @Override
    public void resetPassword(long id, String password) {
        if (adminUserMapper.selectById(id) == null) throw BizException.of(ErrorCode.NOT_FOUND);
        PasswordUtils.checkStrength(password);
        // 清掉二次验证密钥要显式置 null（updateById 会跳过 null 字段）
        adminUserMapper.update(null, new LambdaUpdateWrapper<AdminUser>().eq(AdminUser::getId, id)
                .set(AdminUser::getPasswordHash, PasswordUtils.hash(password)).set(AdminUser::getMustChangePwd, true).set(AdminUser::getTotpSecretEnc, null));
    }

    @Override
    public RoleListVO listRoles() {
        List<RoleDTO> roles = adminRoleMapper.selectList(new LambdaQueryWrapper<AdminRole>().orderByAsc(AdminRole::getCode)).stream()
                .map(r -> new RoleDTO(r.getCode(), r.getName(), r.getPermissions() == null ? List.of() : JsonUtils.read(r.getPermissions(), new TypeReference<List<String>>() {})))
                .toList();
        return new RoleListVO(roles, AdminPermission.catalog());
    }

    @Override
    public void saveRole(RoleDTO dto) {
        if (dto.getCode() == null || !dto.getCode().matches("[a-z][a-z0-9_]{1,31}") || "super".equals(dto.getCode())) throw new BizException(ErrorCode.BAD_REQUEST, "角色编码不合法");
        if (dto.getPermissions() == null || !AdminPermission.catalog().keySet().containsAll(dto.getPermissions())) throw new BizException(ErrorCode.BAD_REQUEST, "包含未知权限点");
        AdminRole e = adminRoleMapper.selectById(dto.getCode());
        boolean exists = e != null;
        if (!exists) {
            e = new AdminRole();
            e.setCode(dto.getCode());
        }
        e.setName(dto.getName());
        e.setPermissions(JsonUtils.write(dto.getPermissions()));
        e.setUpdatedAt(LocalDateTime.now());
        if (exists) adminRoleMapper.updateById(e);
        else adminRoleMapper.insert(e);
    }

    private String joinRoles(List<String> roles) {
        if (roles == null) return "";
        for (String r : roles) if (!"super".equals(r) && adminRoleMapper.selectById(r) == null) throw new BizException(ErrorCode.BAD_REQUEST, "角色不存在：" + r);
        return String.join(",", roles);
    }
}
