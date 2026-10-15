package com.leanmuscle.fitness.dto.admin;

import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 角色（保存和查询共用） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RoleDTO {
    /** 角色编码 */
    private String code;
    /** 名称 */
    private String name;
    /** 权限点 */
    private List<String> permissions;
}
