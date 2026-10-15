package com.leanmuscle.fitness.vo.app;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 公告 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class NoticeVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 标题 */
    private String title;
    /** 内容 */
    private String content;
    /** 是否置顶 */
    private boolean pinned;
    /** 开始时间 */
    private LocalDateTime startAt;
    /** 结束时间 */
    private LocalDateTime endAt;
    /** 是否启用 */
    private boolean enabled;
}
