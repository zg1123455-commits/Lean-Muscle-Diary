package com.leanmuscle.fitness.vo.app;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** AI 回复 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiReplyVO {
    /** 回复内容 */
    private String text;
    /** 今天剩余免费次数 */
    private int remaining;
    /** 每天免费次数（后台「ai.dailyFree」，小程序据此更新额度显示） */
    private int daily;
}
