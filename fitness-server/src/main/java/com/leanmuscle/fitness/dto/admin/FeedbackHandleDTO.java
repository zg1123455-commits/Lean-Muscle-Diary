package com.leanmuscle.fitness.dto.admin;

import jakarta.validation.constraints.Size;
import lombok.Data;

/** 后台：标记反馈处理状态 */
@Data
public class FeedbackHandleDTO {
    /** true 已处理，false 改回待处理 */
    private boolean done;
    /** 处理备注 */
    @Size(max = 500)
    private String remark;
}
