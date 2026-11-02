package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.service.AnalyticsService;
import com.leanmuscle.fitness.vo.admin.AnalyticsVO;
import com.leanmuscle.fitness.vo.admin.AnalyticsVO.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;

/** 跨用户的只读聚合：用 JdbcTemplate 写聚合 SQL，不经过按用户隔离的 Mapper，也不读记录正文 */
@Service
@RequiredArgsConstructor
public class AnalyticsServiceImpl implements AnalyticsService {
    private static final String[][] KINDS = {{"workout", "训练"}, {"meal", "饮食"}, {"body", "身体数据"}, {"diary", "手记"}, {"ai", "AI"}};
    private static final int COHORT_WEEKS = 8;
    /** 留存要看 8 周，周活 / 月活要往前多看 30 天 */
    private static final int MIN_LOOKBACK = 7 * (COHORT_WEEKS + 1) + 30;
    private static final String ACTIVITY_SQL = """
            SELECT user_id, DATE(created_at) d, kind, COUNT(*) n FROM (
              SELECT user_id, created_at, 'workout' kind FROM workout WHERE created_at >= ?
              UNION ALL SELECT user_id, created_at, 'meal' FROM meal WHERE created_at >= ?
              UNION ALL SELECT user_id, created_at, 'body' FROM body_daily WHERE created_at >= ?
              UNION ALL SELECT user_id, created_at, 'diary' FROM diary WHERE created_at >= ?
              UNION ALL SELECT user_id, created_at, 'ai' FROM ai_call_log WHERE created_at >= ? AND user_id IS NOT NULL AND scene <> 'ping'
            ) t GROUP BY user_id, d, kind""";
    private static final String HOURS_SQL = """
            SELECT WEEKDAY(created_at) w, HOUR(created_at) h, COUNT(*) n FROM (
              SELECT created_at FROM workout WHERE created_at >= ?
              UNION ALL SELECT created_at FROM meal WHERE created_at >= ?
              UNION ALL SELECT created_at FROM body_daily WHERE created_at >= ?
              UNION ALL SELECT created_at FROM diary WHERE created_at >= ?
              UNION ALL SELECT created_at FROM ai_call_log WHERE created_at >= ? AND user_id IS NOT NULL AND scene <> 'ping'
            ) t GROUP BY w, h""";

    private final JdbcTemplate jdbc;

    private record Act(long uid, LocalDate day, String kind, long n) {}

    @Override
    public AnalyticsVO analytics(int days) {
        LocalDate today = LocalDate.now(), from = today.minusDays(days - 1), prevFrom = from.minusDays(days);
        LocalDate start = today.minusDays(Math.max(days * 2L, MIN_LOOKBACK) + 30);
        Timestamp t = Timestamp.valueOf(start.atStartOfDay());
        List<Act> acts = jdbc.query(ACTIVITY_SQL, (r, i) -> new Act(r.getLong(1), r.getDate(2).toLocalDate(), r.getString(3), r.getLong(4)), t, t, t, t, t);
        Map<LocalDate, Set<Long>> usersByDay = new HashMap<>();
        acts.forEach(a -> usersByDay.computeIfAbsent(a.day(), k -> new HashSet<>()).add(a.uid()));
        // 用户：id → 注册日期（已注销的不算）
        Map<Long, LocalDate> registered = new HashMap<>();
        jdbc.query("SELECT id, created_at FROM app_user WHERE status <> 3", r -> { registered.put(r.getLong(1), r.getTimestamp(2).toLocalDateTime().toLocalDate()); });

        List<Act> cur = between(acts, from, today), prev = between(acts, prevFrom, from.minusDays(1));
        return new AnalyticsVO(days, summary(days, today, from, prevFrom, usersByDay, registered, cur, prev),
                daily(from, today, acts, usersByDay, registered), features(cur), frequency(cur), retention(today, registered, usersByDay),
                hours(from), funnel(today, registered, acts), aiScenes(from), topExercises(from), topUsers(cur));
    }

    private static List<Act> between(List<Act> acts, LocalDate a, LocalDate b) {
        return acts.stream().filter(x -> !x.day().isBefore(a) && !x.day().isAfter(b)).toList();
    }

    private static long activeIn(Map<LocalDate, Set<Long>> byDay, LocalDate end, int n) {
        Set<Long> s = new HashSet<>();
        for (int i = 0; i < n; i++) s.addAll(byDay.getOrDefault(end.minusDays(i), Set.of()));
        return s.size();
    }

    private static double pct(double a, double b) { return b <= 0 ? 0 : Math.round(a * 1000 / b) / 10.0; }

    private static long uses(List<Act> l) { return l.stream().mapToLong(Act::n).sum(); }

    private static long distinctUsers(List<Act> l) { return l.stream().map(Act::uid).distinct().count(); }

    private static long registeredIn(Map<Long, LocalDate> reg, LocalDate a, LocalDate b) {
        return reg.values().stream().filter(d -> !d.isBefore(a) && !d.isAfter(b)).count();
    }

    /** 周期内日活的平均值 */
    private static double avgDau(Map<LocalDate, Set<Long>> byDay, LocalDate end, int days) {
        long sum = 0;
        for (int i = 0; i < days; i++) sum += byDay.getOrDefault(end.minusDays(i), Set.of()).size();
        return (double) sum / days;
    }

    private Summary summary(int days, LocalDate today, LocalDate from, LocalDate prevFrom, Map<LocalDate, Set<Long>> byDay, Map<Long, LocalDate> reg, List<Act> cur, List<Act> prev) {
        LocalDate prevEnd = from.minusDays(1);
        long mau = activeIn(byDay, today, 30), mauPrev = activeIn(byDay, today.minusDays(30), 30);
        long activeCur = distinctUsers(cur), activePrev = distinctUsers(prev);
        long totalPrev = reg.values().stream().filter(d -> !d.isAfter(prevEnd)).count();
        Map<String, Long> ai = jdbc.queryForObject("SELECT COUNT(*) c, COALESCE(SUM(success = 0), 0) f FROM ai_call_log WHERE created_at >= ? AND user_id IS NOT NULL AND scene <> 'ping'",
                (r, i) -> Map.of("c", r.getLong(1), "f", r.getLong(2)), Timestamp.valueOf(from.atStartOfDay()));
        return new Summary(reg.size(), registeredIn(reg, from, today), registeredIn(reg, prevFrom, prevEnd),
                byDay.getOrDefault(today, Set.of()).size(), byDay.getOrDefault(today.minusDays(1), Set.of()).size(),
                activeIn(byDay, today, 7), activeIn(byDay, today.minusDays(7), 7), mau, mauPrev,
                pct(avgDau(byDay, today, 30), mau), pct(avgDau(byDay, today.minusDays(30), 30), mauPrev),
                pct(activeCur, reg.size()), pct(activePrev, totalPrev), uses(cur), uses(prev),
                activeCur == 0 ? 0 : Math.round(uses(cur) * 10.0 / activeCur) / 10.0, activePrev == 0 ? 0 : Math.round(uses(prev) * 10.0 / activePrev) / 10.0,
                ai.get("c"), pct(ai.get("f"), ai.get("c")));
    }

    private List<Day> daily(LocalDate from, LocalDate today, List<Act> acts, Map<LocalDate, Set<Long>> byDay, Map<Long, LocalDate> reg) {
        Map<LocalDate, Map<String, Long>> kinds = new HashMap<>();
        acts.forEach(a -> kinds.computeIfAbsent(a.day(), k -> new HashMap<>()).merge(a.kind(), a.n(), Long::sum));
        Map<LocalDate, Long> news = reg.values().stream().collect(Collectors.groupingBy(d -> d, Collectors.counting()));
        List<Day> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(today); d = d.plusDays(1)) {
            Map<String, Long> k = kinds.getOrDefault(d, Map.of());
            out.add(new Day(d.toString(), byDay.getOrDefault(d, Set.of()).size(), activeIn(byDay, d, 7), news.getOrDefault(d, 0L),
                    k.getOrDefault("workout", 0L), k.getOrDefault("meal", 0L), k.getOrDefault("body", 0L), k.getOrDefault("diary", 0L), k.getOrDefault("ai", 0L)));
        }
        return out;
    }

    private List<Feature> features(List<Act> cur) {
        long active = distinctUsers(cur);
        return Arrays.stream(KINDS).map(k -> {
            List<Act> l = cur.stream().filter(a -> a.kind().equals(k[0])).toList();
            long n = distinctUsers(l);
            return new Feature(k[0], k[1], n, pct(n, active), uses(l));
        }).sorted(Comparator.comparingLong(Feature::users).reversed()).toList();
    }

    /** 活跃天数分布：区分偶尔来和养成习惯的人 */
    private List<Bucket> frequency(List<Act> cur) {
        Map<Long, Long> days = cur.stream().collect(Collectors.groupingBy(Act::uid, Collectors.mapping(Act::day, Collectors.collectingAndThen(Collectors.toSet(), s -> (long) s.size()))));
        long[][] ranges = {{1, 1}, {2, 3}, {4, 7}, {8, 14}, {15, Long.MAX_VALUE}};
        String[] labels = {"1 天", "2–3 天", "4–7 天", "8–14 天", "15 天以上"};
        List<Bucket> out = new ArrayList<>();
        for (int i = 0; i < ranges.length; i++) {
            long[] r = ranges[i];
            out.add(new Bucket(labels[i], days.values().stream().filter(v -> v >= r[0] && v <= r[1]).count()));
        }
        return out;
    }

    /** 按注册周的留存（最近 8 周） */
    private List<Cohort> retention(LocalDate today, Map<Long, LocalDate> reg, Map<LocalDate, Set<Long>> byDay) {
        LocalDate thisMonday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<Cohort> out = new ArrayList<>();
        for (int c = COHORT_WEEKS - 1; c >= 0; c--) {
            LocalDate mon = thisMonday.minusWeeks(c), sun = mon.plusDays(6);
            Set<Long> users = reg.entrySet().stream().filter(e -> !e.getValue().isBefore(mon) && !e.getValue().isAfter(sun)).map(Map.Entry::getKey).collect(Collectors.toSet());
            List<Double> weeks = new ArrayList<>();
            for (int k = 0; k < COHORT_WEEKS; k++) {
                LocalDate wk = mon.plusWeeks(k);
                if (wk.isAfter(today) || users.isEmpty()) { weeks.add(null); continue; }
                Set<Long> seen = new HashSet<>();
                for (int i = 0; i < 7; i++) seen.addAll(byDay.getOrDefault(wk.plusDays(i), Set.of()));
                seen.retainAll(users);
                weeks.add(pct(seen.size(), users.size()));
            }
            out.add(new Cohort(mon.toString().substring(5), users.size(), weeks));
        }
        return out;
    }

    private List<HourCell> hours(LocalDate from) {
        Timestamp t = Timestamp.valueOf(from.atStartOfDay());
        return jdbc.query(HOURS_SQL, (r, i) -> new HourCell(r.getInt(1), r.getInt(2), r.getLong(3)), t, t, t, t, t);
    }

    /** 从注册到养成习惯的转化 */
    private List<Step> funnel(LocalDate today, Map<Long, LocalDate> reg, List<Act> acts) {
        Long consented = jdbc.queryForObject("SELECT COUNT(DISTINCT c.user_id) FROM privacy_consent c JOIN app_user u ON u.id = c.user_id WHERE u.status <> 3 AND c.scope = 'basic'", Long.class);
        Long recorded = jdbc.queryForObject("""
                SELECT COUNT(*) FROM app_user u WHERE u.status <> 3 AND (
                  EXISTS (SELECT 1 FROM workout x WHERE x.user_id = u.id) OR EXISTS (SELECT 1 FROM meal x WHERE x.user_id = u.id)
                  OR EXISTS (SELECT 1 FROM body_daily x WHERE x.user_id = u.id) OR EXISTS (SELECT 1 FROM diary x WHERE x.user_id = u.id))""", Long.class);
        List<Act> m = between(acts, today.minusDays(29), today).stream().filter(a -> reg.containsKey(a.uid())).toList();
        Map<Long, Set<LocalDate>> days = m.stream().collect(Collectors.groupingBy(Act::uid, Collectors.mapping(Act::day, Collectors.toSet())));
        return List.of(new Step("注册", reg.size()), new Step("同意过隐私", consented == null ? 0 : consented), new Step("做过记录", recorded == null ? 0 : recorded),
                new Step("近 30 天活跃", days.size()), new Step("近 30 天活跃 ≥ 4 天", days.values().stream().filter(s -> s.size() >= 4).count()));
    }

    private List<Scene> aiScenes(LocalDate from) {
        return jdbc.query("""
                SELECT l.scene, COALESCE(MAX(s.name), l.scene), COUNT(*), COALESCE(SUM(l.success = 0), 0), COALESCE(ROUND(AVG(l.latency_ms)), 0)
                FROM ai_call_log l LEFT JOIN ai_scene s ON s.code = l.scene
                WHERE l.created_at >= ? AND l.user_id IS NOT NULL AND l.scene <> 'ping' GROUP BY l.scene ORDER BY COUNT(*) DESC LIMIT 12""",
                (r, i) -> new Scene(r.getString(1), r.getString(2), r.getLong(3), r.getLong(4), r.getLong(5)), Timestamp.valueOf(from.atStartOfDay()));
    }

    private List<Exercise> topExercises(LocalDate from) {
        return jdbc.query("""
                SELECT s.exercise, COUNT(DISTINCT s.user_id), SUM(s.set_no > 0) FROM workout_set s JOIN workout w ON w.id = s.workout_id
                WHERE w.work_date >= ? GROUP BY s.exercise ORDER BY SUM(s.set_no > 0) DESC LIMIT 10""",
                (r, i) -> new Exercise(r.getString(1), r.getLong(2), r.getLong(3)), Date.valueOf(from));
    }

    private List<TopUser> topUsers(List<Act> cur) {
        Map<Long, List<Act>> byUser = cur.stream().collect(Collectors.groupingBy(Act::uid));
        List<Map.Entry<Long, List<Act>>> top = byUser.entrySet().stream()
                .sorted(Comparator.<Map.Entry<Long, List<Act>>>comparingLong(e -> e.getValue().stream().map(Act::day).distinct().count()).thenComparingLong(e -> uses(e.getValue())).reversed())
                .limit(10).toList();
        Map<Long, String> nick = new HashMap<>();
        if (!top.isEmpty()) {
            String in = top.stream().map(e -> String.valueOf(e.getKey())).collect(Collectors.joining(","));
            jdbc.query("SELECT id, nickname FROM app_user WHERE id IN (" + in + ")", r -> { nick.put(r.getLong(1), r.getString(2)); });
        }
        return top.stream().map(e -> new TopUser(String.valueOf(e.getKey()), nick.get(e.getKey()), e.getValue().stream().map(Act::day).distinct().count(), uses(e.getValue()),
                e.getValue().stream().map(Act::day).max(Comparator.naturalOrder()).map(LocalDate::toString).orElse(""))).toList();
    }
}
