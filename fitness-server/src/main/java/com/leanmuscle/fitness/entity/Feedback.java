package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 意见反馈（表 feedback） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("feedback")
public class Feedback extends BaseEntity {
    private Long userId;
    /** 反馈内容 */
    private String content;
    /** 联系方式（选填） */
    private String contact;
    /** 本机操作日志（用户勾选才有） */
    private String opLog;
    /** 小程序版本 */
    private String appVersion;
    /** 0 待处理 1 已处理 */
    private Integer status;
    /** 处理备注 */
    private String remark;
    /** 处理人 */
    private Long handledBy;
}
