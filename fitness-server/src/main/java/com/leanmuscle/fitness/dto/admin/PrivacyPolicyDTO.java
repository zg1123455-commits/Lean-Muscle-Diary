package com.leanmuscle.fitness.dto.admin;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 发布新版隐私协议（版本号自动加 1） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PrivacyPolicyDTO {
    /** 标题 */
    private String title;
    /** 隐私政策地址（https） */
    private String privacyUrl;
    /** 用户协议地址（https） */
    private String termsUrl;
    /** 更新摘要 */
    private String summary;
    /** 生效时间（空=立即） */
    private LocalDateTime effectiveAt;
}
