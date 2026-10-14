package com.fit.config.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("sys_config")
public class SysConfig {
    @TableId(value = "cfg_key", type = IdType.INPUT)
    private String cfgKey;
    private String cfgValue;
    private String remark;
    private Long updatedBy;
    private LocalDateTime updatedAt;

    public String getCfgKey() { return cfgKey; }
    public void setCfgKey(String v) { cfgKey = v; }
    public String getCfgValue() { return cfgValue; }
    public void setCfgValue(String v) { cfgValue = v; }
    public String getRemark() { return remark; }
    public void setRemark(String v) { remark = v; }
    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long v) { updatedBy = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { updatedAt = v; }
}
