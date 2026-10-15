package com.leanmuscle.fitness.vo.admin;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 隐私协议版本 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PrivacyPolicyVO {
    /** 版本号 */
    private int version;
    /** 标题 */
    private String title;
    /** 隐私政策地址 */
    private String privacyUrl;
    /** 用户协议地址 */
    private String termsUrl;
    /** 摘要 */
    private String summary;
    /** 生效时间 */
    private LocalDateTime effectiveAt;
}
