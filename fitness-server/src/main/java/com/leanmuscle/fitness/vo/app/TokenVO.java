package com.leanmuscle.fitness.vo.app;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 登录结果：访问令牌、刷新令牌、请求签名密钥 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TokenVO {
    /** 访问令牌（2 小时） */
    private String token;
    /** 刷新令牌（30 天，一次性） */
    private String refreshToken;
    /** 请求签名密钥 */
    private String signKey;
    /** 访问令牌有效秒数 */
    private long expiresIn;
    /** 用户 ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long uid;
}
