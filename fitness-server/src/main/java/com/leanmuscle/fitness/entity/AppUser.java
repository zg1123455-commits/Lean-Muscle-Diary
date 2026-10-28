package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 小程序用户（表 app_user） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("app_user")
public class AppUser extends BaseEntity {
    /** 微信 openid */
    private String openid;
    /** 微信 unionid */
    private String unionid;
    /** 昵称 */
    private String nickname;
    /** 头像文件 ID */
    private String avatarFileId;
    /** 手机号（AES-GCM 加密） */
    private String phoneEnc;
    /** 打码手机号 */
    private String phoneMask;
    /** 状态，见 UserStatus */
    private Integer status;
    /** 最近登录时间 */
    private LocalDateTime lastLoginAt;
    /** 申请注销时间 */
    private LocalDateTime deletionRequestedAt;
}
