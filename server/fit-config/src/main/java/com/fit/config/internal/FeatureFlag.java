package com.fit.config.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("feature_flag")
public class FeatureFlag {
    @TableId(type = IdType.INPUT)
    private String code;
    private String name;
    private Boolean enabled;
    private Integer rolloutPercent;
    private String whitelist;
    private String remark;
    private Long updatedBy;
    private LocalDateTime updatedAt;

    public String getCode() { return code; }
    public void setCode(String v) { code = v; }
    public String getName() { return name; }
    public void setName(String v) { name = v; }
    public Boolean getEnabled() { return enabled; }
    public void setEnabled(Boolean v) { enabled = v; }
    public Integer getRolloutPercent() { return rolloutPercent; }
    public void setRolloutPercent(Integer v) { rolloutPercent = v; }
    public String getWhitelist() { return whitelist; }
    public void setWhitelist(String v) { whitelist = v; }
    public String getRemark() { return remark; }
    public void setRemark(String v) { remark = v; }
    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long v) { updatedBy = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { updatedAt = v; }
}
