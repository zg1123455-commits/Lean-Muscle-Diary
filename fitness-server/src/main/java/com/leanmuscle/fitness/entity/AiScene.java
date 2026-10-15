package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** AI 场景路由（表 ai_scene） */
@Data
@TableName("ai_scene")
public class AiScene {
    /** 场景编码（主键） */
    @TableId(type = IdType.INPUT)
    private String code;
    /** 名称 */
    private String name;
    /** 主服务商 */
    private Long providerId;
    /** 模型（空=服务商默认） */
    private String model;
    /** temperature */
    private Double temperature;
    /** 最大输出 token */
    private Integer maxTokens;
    /** 备用服务商 */
    private Long fallbackProviderId;
    /** 是否允许图片 */
    private Boolean vision;
    /** 输入字数上限 */
    private Integer maxInputChars;
    /** 是否启用 */
    private Boolean enabled;
    /** 修改时间 */
    private LocalDateTime updatedAt;
}
