package com.leanmuscle.fitness.vo.admin;

import com.leanmuscle.fitness.dto.admin.RoleDTO;
import java.util.List;
import java.util.Map;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 角色列表和全部权限点 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RoleListVO {
    /** 角色 */
    private List<RoleDTO> roles;
    /** 全部权限点：编码 → 说明 */
    private Map<String, String> perms;
}
