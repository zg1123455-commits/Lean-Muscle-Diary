package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 用户同意记录 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PrivacyConsentVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 用户 ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long userId;
    /** 协议版本 */
    private int policyVersion;
    /** 范围 */
    private String scope;
    /** 同意时间 */
    private LocalDateTime agreedAt;
    /** 撤回时间 */
    private LocalDateTime revokedAt;
    /** IP */
    private String ip;
}
