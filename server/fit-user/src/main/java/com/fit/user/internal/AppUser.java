package com.fit.user.internal;

import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

import java.time.LocalDateTime;

@TableName("app_user")
public class AppUser extends BaseEntity {
    private String openid;
    private String unionid;
    private String nickname;
    private String avatarFileId;
    private Integer status;
    private LocalDateTime lastLoginAt;
    private LocalDateTime deletionRequestedAt;

    public String getOpenid() { return openid; }
    public void setOpenid(String v) { openid = v; }
    public String getUnionid() { return unionid; }
    public void setUnionid(String v) { unionid = v; }
    public String getNickname() { return nickname; }
    public void setNickname(String v) { nickname = v; }
    public String getAvatarFileId() { return avatarFileId; }
    public void setAvatarFileId(String v) { avatarFileId = v; }
    public Integer getStatus() { return status; }
    public void setStatus(Integer v) { status = v; }
    public LocalDateTime getLastLoginAt() { return lastLoginAt; }
    public void setLastLoginAt(LocalDateTime v) { lastLoginAt = v; }
    public LocalDateTime getDeletionRequestedAt() { return deletionRequestedAt; }
    public void setDeletionRequestedAt(LocalDateTime v) { deletionRequestedAt = v; }
}
