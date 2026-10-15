package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 重置管理员密码 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ResetPasswordDTO {
    /** 新密码 */
    @NotBlank @Size(max = 128)
    private String password;
}
