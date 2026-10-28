package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 小程序用户（后台列表） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AppUserVO {
    /** 用户 ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** openid（后台只显示末 6 位） */
    private String openid;
    /** 昵称 */
    private String nickname;
    /** 头像文件 ID */
    private String avatarFileId;
    /** 打码手机号 */
    private String phone;
    /** 状态：0 正常 1 封禁 2 注销中 3 已注销 */
    private int status;
    /** 注册时间 */
    private LocalDateTime createdAt;
    /** 最近登录 */
    private LocalDateTime lastLoginAt;
    /** 申请注销时间 */
    private LocalDateTime deletionRequestedAt;
}
