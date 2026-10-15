package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 微信登录：wx.login 拿到的 code */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class WxLoginDTO {
    /** 登录 code */
    @NotBlank @Size(max = 128)
    private String code;
}
