package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.admin.AdminAccountDTO;
import com.leanmuscle.fitness.dto.admin.RoleDTO;
import com.leanmuscle.fitness.vo.admin.AdminAccountVO;
import com.leanmuscle.fitness.vo.admin.RoleListVO;

import java.util.List;

/** 后台账号与角色（RBAC） */
public interface AdminAccountService {
    List<AdminAccountVO> list();

    void create(AdminAccountDTO dto);

    void update(long id, AdminAccountDTO dto, long operatorId);

    /** 重置密码，同时清掉二次验证，由本人重新绑定 */
    void resetPassword(long id, String password);

    RoleListVO listRoles();

    void saveRole(RoleDTO dto);
}
