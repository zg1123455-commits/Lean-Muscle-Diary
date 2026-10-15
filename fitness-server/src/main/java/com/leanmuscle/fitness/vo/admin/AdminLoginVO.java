package com.leanmuscle.fitness.vo.admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 后台登录结果 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminLoginVO {
    /** 会话令牌 */
    private String token;
    /** 管理员信息 */
    private AdminProfileVO me;
}
