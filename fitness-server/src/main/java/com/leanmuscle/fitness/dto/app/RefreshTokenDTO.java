package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 刷新令牌 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RefreshTokenDTO {
    /** 刷新令牌 */
    @NotBlank @Size(max = 128)
    private String refreshToken;
}
