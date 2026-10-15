package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.util.List;
import java.util.Set;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 当前管理员信息和权限 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminProfileVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 账号 */
    private String username;
    /** 显示名 */
    private String displayName;
    /** 角色 */
    private List<String> roles;
    /** 权限点 */
    private Set<String> perms;
    /** 是否已开启二次验证 */
    private boolean totpEnabled;
    /** 是否必须先改密码 */
    private boolean mustChangePwd;
}
