package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 后台账号 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminAccountVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 账号 */
    private String username;
    /** 显示名 */
    private String displayName;
    /** 角色 */
    private List<String> roles;
    /** 是否启用 */
    private boolean enabled;
    /** 是否开启二次验证 */
    private boolean totpEnabled;
    /** 最近登录时间 */
    private LocalDateTime lastLoginAt;
    /** 最近登录 IP */
    private String lastLoginIp;
}
