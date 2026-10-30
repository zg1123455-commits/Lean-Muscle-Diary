package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDate;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 手记（表 diary） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("diary")
public class Diary extends BaseEntity {
    /** 用户 ID */
    private Long userId;
    /** 客户端生成的 ID（幂等） */
    private String clientId;
    /** 日期 */
    private LocalDate entryDate;
    /** 正文 */
    private String text;
    /** 心情 0–4 */
    private Integer mood;
    /** AI 整理的标签（逗号分隔） */
    private String tags;
    /** AI 整理的一句话总结 */
    private String summary;
    /** AI 给的建议 */
    private String advice;
}
