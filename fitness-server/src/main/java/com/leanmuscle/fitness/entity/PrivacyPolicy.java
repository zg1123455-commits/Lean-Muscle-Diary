package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 隐私协议版本（表 privacy_policy） */
@Data
@TableName("privacy_policy")
public class PrivacyPolicy {
    /** 版本号（主键） */
    @TableId(type = IdType.INPUT)
    private Integer version;
    /** 标题 */
    private String title;
    /** 隐私政策地址 */
    private String privacyUrl;
    /** 用户协议地址 */
    private String termsUrl;
    /** 更新摘要 */
    private String summary;
    /** 生效时间 */
    private LocalDateTime effectiveAt;
    /** 发布人（管理员 ID） */
    private Long createdBy;
}
