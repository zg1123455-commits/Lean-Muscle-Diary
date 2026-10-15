package com.leanmuscle.fitness.dto.admin;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 新建 / 修改公告（id 为空=新建） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class NoticeDTO {
    /** ID */
    private Long id;
    /** 标题 */
    private String title;
    /** 内容 */
    private String content;
    /** 是否置顶 */
    private boolean pinned;
    /** 开始时间（空=立即） */
    private LocalDateTime startAt;
    /** 结束时间（空=不结束） */
    private LocalDateTime endAt;
    /** 是否启用 */
    private boolean enabled;
}
