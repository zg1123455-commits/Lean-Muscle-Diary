package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 站内公告（表 notice） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("notice")
public class Notice extends BaseEntity {
    /** 标题 */
    private String title;
    /** 内容 */
    private String content;
    /** 是否置顶 */
    private Boolean pinned;
    /** 开始时间 */
    private LocalDateTime startAt;
    /** 结束时间（空=不结束） */
    private LocalDateTime endAt;
    /** 是否启用 */
    private Boolean enabled;
    /** 修改人 */
    private Long updatedBy;
}
