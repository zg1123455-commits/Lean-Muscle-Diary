package com.fit.privacy.internal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("privacy_consent")
public class PrivacyConsent {
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;
    private Long userId;
    private Integer policyVersion;
    private String scope;
    private LocalDateTime agreedAt;
    private LocalDateTime revokedAt;
    private String ip;
    private String userAgent;

    public Long getId() { return id; }
    public void setId(Long v) { id = v; }
    public Long getUserId() { return userId; }
    public void setUserId(Long v) { userId = v; }
    public Integer getPolicyVersion() { return policyVersion; }
    public void setPolicyVersion(Integer v) { policyVersion = v; }
    public String getScope() { return scope; }
    public void setScope(String v) { scope = v; }
    public LocalDateTime getAgreedAt() { return agreedAt; }
    public void setAgreedAt(LocalDateTime v) { agreedAt = v; }
    public LocalDateTime getRevokedAt() { return revokedAt; }
    public void setRevokedAt(LocalDateTime v) { revokedAt = v; }
    public String getIp() { return ip; }
    public void setIp(String v) { ip = v; }
    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String v) { userAgent = v; }
}
