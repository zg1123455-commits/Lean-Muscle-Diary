package com.fit.sync.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("user_snapshot")
public class UserSnapshot {
    @TableId(type = IdType.INPUT)
    private Long userId;
    private Integer version;
    private String dataEnc;
    private Integer size;
    private LocalDateTime updatedAt;

    public Long getUserId() { return userId; }
    public void setUserId(Long v) { userId = v; }
    public Integer getVersion() { return version; }
    public void setVersion(Integer v) { version = v; }
    public String getDataEnc() { return dataEnc; }
    public void setDataEnc(String v) { dataEnc = v; }
    public Integer getSize() { return size; }
    public void setSize(Integer v) { size = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { updatedAt = v; }
}
