package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 微信运动步数：wx.login 的新 code（换 session_key 解密用）+ wx.getWeRunData 返回的加密数据 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class WeRunDTO {
    @NotBlank
    @Pattern(regexp = "[A-Za-z0-9_-]{6,128}")
    private String code;
    @NotBlank
    @Size(max = 20000)
    @Pattern(regexp = "[A-Za-z0-9+/=]+")
    private String encryptedData;
    @NotBlank
    @Pattern(regexp = "[A-Za-z0-9+/=]{16,32}")
    private String iv;
}
