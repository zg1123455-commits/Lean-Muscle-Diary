package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 用户同意记录（表 privacy_consent） */
@Data
@TableName("privacy_consent")
public class PrivacyConsent {
    /** 主键 */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;
    /** 用户 ID */
    private Long userId;
    /** 同意的协议版本 */
    private Integer policyVersion;
    /** 授权范围：basic / health */
    private String scope;
    /** 同意时间 */
    private LocalDateTime agreedAt;
    /** 撤回时间 */
    private LocalDateTime revokedAt;
    /** 同意时的 IP */
    private String ip;
    /** 同意时的设备信息 */
    private String userAgent;
}
