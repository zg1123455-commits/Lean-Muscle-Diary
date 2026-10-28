package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 手机号快捷登录：小程序 getPhoneNumber 返回的 code（5 分钟有效、只能用一次） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PhoneBindDTO {
    @NotBlank
    @Pattern(regexp = "[A-Za-z0-9_-]{6,256}")
    private String code;
}
