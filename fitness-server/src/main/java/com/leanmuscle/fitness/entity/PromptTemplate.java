package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 提示词版本（表 prompt_template） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("prompt_template")
public class PromptTemplate extends BaseEntity {
    /** 场景编码 */
    private String sceneCode;
    /** 版本号 */
    private Integer version;
    /** 系统提示词 */
    private String systemPrompt;
    /** draft / active / archived */
    private String status;
    /** 创建人 */
    private Long createdBy;
}
