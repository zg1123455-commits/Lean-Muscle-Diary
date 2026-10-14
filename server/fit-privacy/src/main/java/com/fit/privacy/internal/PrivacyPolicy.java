package com.fit.privacy.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("privacy_policy")
public class PrivacyPolicy {
    @TableId(type = IdType.INPUT)
    private Integer version;
    private String title;
    private String privacyUrl;
    private String termsUrl;
    private String summary;
    private LocalDateTime effectiveAt;
    private Long createdBy;

    public Integer getVersion() { return version; }
    public void setVersion(Integer v) { version = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { title = v; }
    public String getPrivacyUrl() { return privacyUrl; }
    public void setPrivacyUrl(String v) { privacyUrl = v; }
    public String getTermsUrl() { return termsUrl; }
    public void setTermsUrl(String v) { termsUrl = v; }
    public String getSummary() { return summary; }
    public void setSummary(String v) { summary = v; }
    public LocalDateTime getEffectiveAt() { return effectiveAt; }
    public void setEffectiveAt(LocalDateTime v) { effectiveAt = v; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long v) { createdBy = v; }
}
