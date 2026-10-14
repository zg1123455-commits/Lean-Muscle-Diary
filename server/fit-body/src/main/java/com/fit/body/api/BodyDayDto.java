package com.fit.body.api;

import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * 某一天的身体数据（整天覆盖写入，客户端每次提交当天完整的一份）。空值表示当天没记。
 * energy：0 很累 / 1 一般 / 2 好；pain：不适部位和程度（0 酸胀 / 1 明显疼痛 / 2 剧痛）。
 */
public record BodyDayDto(
        @NotNull LocalDate date,
        Double weight, Double bf, Integer steps, Double sleep, Integer cardio,
        Double waist, Double chest, Double arm, Double neck, Double hip,
        @Min(0) @Max(20000) Integer water,
        @Min(0) @Max(2) Integer energy,
        @Size(max = 10) Map<String, Boolean> supp,
        @Size(max = 10) List<@Size(max = 8) String> pain,
        @Min(0) @Max(2) Integer painLevel) {}
