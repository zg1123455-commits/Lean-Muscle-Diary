package com.leanmuscle.fitness.vo.app;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 小程序启动配置（公开，不含个人信息） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class BootstrapVO {
    /** 当前隐私协议版本 */
    private int policyVersion;
    /** 协议地址：privacy、terms */
    private Map<String, String> docs;
    /** 功能开关 */
    private Map<String, Boolean> features;
    /** 边界值 */
    private Map<String, Object> limits;
    /** 每天免费 AI 次数 */
    private int aiDailyFree;
    /** 默认参数 */
    private JsonNode props;
    /** 字体地址 */
    private String fontUrl;
    /** 提示图片 */
    private JsonNode tipImages;
    /** 分享卡片：title、imageUrl */
    private JsonNode share;
}
