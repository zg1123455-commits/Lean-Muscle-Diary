package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 后台登录 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminLoginDTO {
    /** 账号 */
    @NotBlank @Size(max = 32)
    private String username;
    /** 密码 */
    @NotBlank @Size(max = 128)
    private String password;
    /** 二次验证码（开启后必填） */
    @Size(max = 6)
    private String otp;
}
