package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 修改系统参数 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ConfigUpdateDTO {
    /** 参数值（JSON） */
    @NotBlank @Size(max = 100000)
    private String value;
    /** 说明 */
    @Size(max = 255)
    private String remark;
}
