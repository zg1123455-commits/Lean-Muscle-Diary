package com.fit.nutrition.api;

import jakarta.validation.constraints.*;

import java.time.LocalDate;

/** 一餐：日期、餐次、吃了什么、蛋白质 g、热量 kcal、来源（本地估算 / AI 估算 / 拍照识别…） */
public record MealDto(
        String id,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{8,64}") String clientId,
        @NotNull LocalDate date,
        @NotBlank @Pattern(regexp = "早餐|午餐|晚餐|加餐") String slot,
        @NotBlank @Size(max = 200) String text,
        @Min(0) @Max(500) int protein,
        @Min(0) @Max(10000) int kcal,
        @Size(max = 64) String source) {}
