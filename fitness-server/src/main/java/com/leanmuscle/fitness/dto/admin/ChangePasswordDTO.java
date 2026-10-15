package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 修改自己的密码 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChangePasswordDTO {
    /** 原密码 */
    @NotBlank
    private String oldPassword;
    /** 新密码（至少 12 位，含字母、数字、符号） */
    @NotBlank @Size(max = 128)
    private String newPassword;
}
