package com.leanmuscle.fitness.dto.admin;

import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 新建 / 修改后台账号（修改时不传的字段不变） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminAccountDTO {
    /** 账号 */
    private String username;
    /** 显示名 */
    private String displayName;
    /** 角色编码 */
    private List<String> roles;
    /** 是否启用 */
    private Boolean enabled;
    /** 初始密码（只在新建时用） */
    private String password;
}
