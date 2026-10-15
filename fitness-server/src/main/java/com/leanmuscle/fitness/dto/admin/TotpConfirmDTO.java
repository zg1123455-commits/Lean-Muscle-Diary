package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 确认开启二次验证 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TotpConfirmDTO {
    /** 验证器上的 6 位数字 */
    @NotBlank @Size(min = 6, max = 6)
    private String code;
}
