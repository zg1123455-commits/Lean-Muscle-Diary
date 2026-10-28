package com.leanmuscle.fitness.vo.app;

import java.time.LocalDate;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 微信运动步数：今天的步数和最近 30 天每天的步数 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class WeRunVO {
    private int today;
    private List<Day> days;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Day {
        private LocalDate date;
        private int step;
    }
}
