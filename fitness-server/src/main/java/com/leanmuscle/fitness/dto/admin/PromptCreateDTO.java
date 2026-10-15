package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 新建提示词版本 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PromptCreateDTO {
    /** 场景编码 */
    @NotBlank
    private String scene;
    /** 系统提示词 */
    @NotBlank @Size(max = 8000)
    private String systemPrompt;
}
