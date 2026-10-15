package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 撤回授权 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PrivacyRevokeDTO {
    /** 授权范围 */
    @NotBlank
    private String scope;
}
