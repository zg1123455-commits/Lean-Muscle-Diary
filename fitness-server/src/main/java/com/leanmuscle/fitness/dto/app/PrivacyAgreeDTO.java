package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 同意隐私协议 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PrivacyAgreeDTO {
    /** 同意的协议版本 */
    @Min(1) @Max(10000)
    private int policyVersion;
    /** 授权范围：basic 基础 / health 健康数据 */
    @NotBlank
    private String scope;
}
