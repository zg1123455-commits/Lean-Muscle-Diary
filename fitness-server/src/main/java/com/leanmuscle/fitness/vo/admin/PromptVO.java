package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 提示词版本 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PromptVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 场景 */
    private String scene;
    /** 版本 */
    private int version;
    /** 提示词 */
    private String systemPrompt;
    /** draft / active / archived */
    private String status;
    /** 创建时间 */
    private LocalDateTime createdAt;
}
