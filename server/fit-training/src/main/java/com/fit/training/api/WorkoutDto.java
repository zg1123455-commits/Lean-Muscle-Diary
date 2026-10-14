package com.fit.training.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;

/** 一次训练：日期、计划日（推/拉/腿）、每个动作的每一组 */
public record WorkoutDto(
        String id,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{8,64}") String clientId,
        @NotNull LocalDate date,
        @NotBlank @Size(max = 8) String dayName,
        @Min(0) @Max(20) int planIndex,
        @Min(0) @Max(5000) int kcal,
        @Min(0) @Max(600) int durationMin,
        @NotNull @Size(max = 20) List<@Valid Exercise> exercises) {

    public record Exercise(@NotBlank @Size(max = 32) String name, @Min(1) @Max(100) int lo, @Min(1) @Max(100) int hi, boolean big,
                           @NotNull @Size(max = 20) List<@Valid SetDto> sets) {}

    /** 重量 kg（0 = 自重）、次数、感受（轻松 / 刚好 / 力竭，可空） */
    public record SetDto(@DecimalMin("0") @DecimalMax("500") double w, @Min(0) @Max(100) int r, @Size(max = 4) String f) {}
}
