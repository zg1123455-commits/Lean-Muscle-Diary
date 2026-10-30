package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 一餐（提交和查询共用） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class MealDTO {
    /** 服务端 ID（查询时返回） */
    private String id;
    /** 客户端 ID（幂等） */
    @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{8,64}")
    private String clientId;
    /** 日期 */
    @NotNull
    private LocalDate date;
    /** 餐次 */
    @NotBlank @Pattern(regexp = "早餐|午餐|晚餐|加餐")
    private String slot;
    /** 吃了什么 */
    @NotBlank @Size(max = 200)
    private String text;
    /** 蛋白质 g */
    @Min(0) @Max(500)
    private int protein;
    /** 热量 kcal */
    @Min(0) @Max(10000)
    private int kcal;
    /** 来源（本地估算 / AI 估算 / 拍照识别…） */
    @Size(max = 64)
    private String source;
    /** 脂肪 g（没估算时为空） */
    @Min(0) @Max(500)
    private Integer fat;
    /** 碳水 g */
    @Min(0) @Max(1000)
    private Integer carb;
    /** 膳食纤维 g */
    @Min(0) @Max(200)
    private Integer fiber;
}
