package com.leanmuscle.fitness.dto.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** AI 场景路由（保存和查询共用） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiSceneDTO {
    /** 场景编码 */
    private String code;
    /** 名称 */
    private String name;
    /** 主服务商 */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long providerId;
    /** 模型（空=服务商默认） */
    private String model;
    /** temperature 0–2 */
    private double temperature;
    /** 最大输出 token */
    private int maxTokens;
    /** 备用服务商 */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long fallbackProviderId;
    /** 是否允许图片 */
    private boolean vision;
    /** 输入字数上限 */
    private int maxInputChars;
    /** 是否启用 */
    private boolean enabled;
}
