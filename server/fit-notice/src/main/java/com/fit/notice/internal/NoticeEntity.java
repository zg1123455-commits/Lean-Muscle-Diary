package com.fit.notice.internal;

import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDateTime;

@TableName("notice")
public class NoticeEntity extends BaseEntity {
    private String title;
    private String content;
    private Boolean pinned;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private Boolean enabled;
    private Long updatedBy;

    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public String getContent() { return content; }
    public void setContent(String v) { content = v; }
    public Boolean getPinned() { return pinned; }
    public void setPinned(Boolean v) { pinned = v; }
    public LocalDateTime getStartAt() { return startAt; }
    public void setStartAt(LocalDateTime v) { startAt = v; }
    public LocalDateTime getEndAt() { return endAt; }
    public void setEndAt(LocalDateTime v) { endAt = v; }
    public Boolean getEnabled() { return enabled; }
    public void setEnabled(Boolean v) { enabled = v; }
    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long v) { updatedBy = v; }
}
