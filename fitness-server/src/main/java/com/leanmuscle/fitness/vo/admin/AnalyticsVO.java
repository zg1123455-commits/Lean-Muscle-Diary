package com.leanmuscle.fitness.vo.admin;

import java.util.List;

/**
 * 后台用户分析。「活跃」= 当天在服务器上产生过记录或调用过 AI；没登录的用户数据只在手机，这里统计不到。
 * 比例都是百分数，保留一位小数。
 */
public record AnalyticsVO(int days, Summary summary, List<Day> daily, List<Feature> features, List<Bucket> frequency,
                          List<Cohort> retention, List<HourCell> hours, List<Step> funnel, List<Scene> aiScenes,
                          List<Exercise> topExercises, List<TopUser> topUsers) {
    /** 带 Prev 的是上一个相同长度周期的值，用来算环比 */
    public record Summary(long usersTotal, long newUsers, long newUsersPrev, long dau, long dauPrev, long wau, long wauPrev,
                          long mau, long mauPrev, double stickiness, double stickinessPrev, double participation, double participationPrev,
                          long uses, long usesPrev, double avgUses, double avgUsesPrev, long aiCalls, double aiFailRate) {}
    public record Day(String date, long dau, long wau, long newUsers, long workout, long meal, long body, long diary, long ai) {}
    /** 这段时间活跃用户里，用过这个功能的人数和占比 */
    public record Feature(String key, String name, long users, double pct, long uses) {}
    public record Bucket(String label, long users) {}
    /** 按注册周分组；weeks[k] = 注册后第 k 周还活跃的比例，还没到的周为 null */
    public record Cohort(String week, long size, List<Double> weeks) {}
    /** weekday 0 = 周一 */
    public record HourCell(int weekday, int hour, long uses) {}
    public record Step(String name, long users) {}
    public record Scene(String scene, String name, long calls, long failures, long avgMs) {}
    public record Exercise(String name, long users, long sets) {}
    public record TopUser(String id, String nickname, long activeDays, long uses, String lastDate) {}
}
