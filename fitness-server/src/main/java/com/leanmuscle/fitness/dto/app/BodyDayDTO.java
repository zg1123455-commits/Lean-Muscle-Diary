package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 某一天的身体数据（整天覆盖写入；空值表示当天没记） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class BodyDayDTO {
    /** 日期 */
    @NotNull
    private LocalDate date;
    /** 体重 kg */
    private Double weight;
    /** 体脂率 % */
    private Double bf;
    /** 步数 */
    private Integer steps;
    /** 睡眠小时 */
    private Double sleep;
    /** 有氧分钟 */
    private Integer cardio;
    /** 腰围 */
    private Double waist;
    /** 胸围 */
    private Double chest;
    /** 臂围 */
    private Double arm;
    /** 颈围 */
    private Double neck;
    /** 臀围 */
    private Double hip;
    /** 饮水 ml */
    @Min(0) @Max(20000)
    private Integer water;
    /** 精神：0 很累 / 1 一般 / 2 好 */
    @Min(0) @Max(2)
    private Integer energy;
    /** 补剂打卡 */
    @Size(max = 10)
    private Map<String, Boolean> supp;
    /** 不适部位 */
    @Size(max = 10)
    private List<@Size(max = 8) String> pain;
    /** 不适程度：0 酸胀 / 1 明显疼痛 / 2 剧痛 */
    @Min(0) @Max(2)
    private Integer painLevel;
}
