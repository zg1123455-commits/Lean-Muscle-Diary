package com.leanmuscle.fitness.vo.app;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 昵称和头像 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserProfileVO {
    /** 昵称 */
    private String nickname;
    /** 头像地址（10 分钟有效） */
    private String avatarUrl;
    /** 打码手机号（未绑定为空） */
    private String phone;
}
