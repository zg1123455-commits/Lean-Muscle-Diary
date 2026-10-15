package com.leanmuscle.fitness.dto.app;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 一次训练：日期、计划日、每个动作的每一组（提交和查询共用） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class WorkoutDTO {
    /** 服务端 ID（查询时返回） */
    private String id;
    /** 客户端 ID（幂等，同一个 ID 重复提交=更新） */
    @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{8,64}")
    private String clientId;
    /** 训练日期 */
    @NotNull
    private LocalDate date;
    /** 计划日名称（推/拉/腿） */
    @NotBlank @Size(max = 8)
    private String dayName;
    /** 计划中的第几天 */
    @Min(0) @Max(20)
    private int planIndex;
    /** 消耗热量 */
    @Min(0) @Max(5000)
    private int kcal;
    /** 时长分钟 */
    @Min(0) @Max(600)
    private int durationMin;
    /** 动作列表 */
    @NotNull @Size(max = 20)
    private List<@Valid Exercise> exercises;

    /** 一个动作：名称、目标次数区间、是否大重量复合动作、各组 */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Exercise {
        @NotBlank @Size(max = 32)
        private String name;
        @Min(1) @Max(100)
        private int lo;
        @Min(1) @Max(100)
        private int hi;
        private boolean big;
        @NotNull @Size(max = 20)
        private List<@Valid SetItem> sets;
    }

    /** 一组：重量 kg（0 = 自重）、次数、感受（轻松 / 刚好 / 力竭，可空） */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SetItem {
        @DecimalMin("0") @DecimalMax("500")
        private double w;
        @Min(0) @Max(100)
        private int r;
        @Size(max = 4)
        private String f;
    }
}
