package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.common.util.NumberUtils;
import com.leanmuscle.fitness.dto.app.BodyDayDTO;
import com.leanmuscle.fitness.dto.app.MealDTO;
import com.leanmuscle.fitness.dto.app.WorkoutDTO;
import com.leanmuscle.fitness.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AiUserDataServiceImpl implements AiUserDataService {
    /** 需要参考历史记录的场景；识图、文字估算、连接测试不需要 */
    private static final Set<String> SCENES = Set.of("chat", "coach", "report", "meal_rec", "progression", "workout_review", "swap");
    private static final DateTimeFormatter MD = DateTimeFormatter.ofPattern("MM-dd");
    /** 拼进提示词的上限（字符），超出时丢掉最早的训练 */
    private static final int MAX_CHARS = 3500;

    private final WorkoutService workoutService;
    private final MealService mealService;
    private final BodyService bodyService;
    private final ConfigService configService;

    @Override
    public String contextFor(long userId, String sceneCode) {
        if (!SCENES.contains(sceneCode)) return null;
        int days = Math.min(90, Math.max(7, configService.get("ai.dataDays", Integer.class, 28)));
        String body = bodySummary(bodyService.list(userId, days));
        String meals = mealSummary(mealService.list(userId, Math.min(days, 14)));
        List<String> workouts = workoutLines(workoutService.list(userId, days));
        if (body == null && meals == null && workouts.isEmpty()) return null;

        StringBuilder head = new StringBuilder("今天 ").append(LocalDate.now()).append('\n');
        if (body != null) head.append("【身体数据（最近 ").append(days).append(" 天）】\n").append(body);
        if (meals != null) head.append("【饮食（最近 ").append(Math.min(days, 14)).append(" 天，每天合计）】\n").append(meals);
        // 训练记录按新到旧，放不下时丢掉最早的
        StringBuilder w = new StringBuilder();
        int kept = 0;
        for (String line : workouts) {
            if (head.length() + w.length() + line.length() > MAX_CHARS) break;
            w.append(line).append('\n');
            kept++;
        }
        if (!workouts.isEmpty()) head.append("【训练（最近 ").append(days).append(" 天共 ").append(workouts.size()).append(" 次")
                .append(kept < workouts.size() ? "，列出最近 " + kept + " 次" : "").append("，重量 kg × 次数）】\n").append(w);
        return head.toString().strip();
    }

    static List<String> workoutLines(List<WorkoutDTO> list) {
        List<String> out = new ArrayList<>();
        for (WorkoutDTO w : list) {
            String ex = w.getExercises() == null ? "" : w.getExercises().stream().map(e -> e.getName() + " " + (e.getSets() == null || e.getSets().isEmpty() ? "未做组"
                    : e.getSets().stream().map(s -> NumberUtils.plain(s.getW()) + "×" + s.getR()).collect(Collectors.joining(",")))).collect(Collectors.joining("；"));
            out.add(w.getDate().format(MD) + " " + Objects.toString(w.getDayName(), "") + "：" + ex);
        }
        return out;
    }

    static String mealSummary(List<MealDTO> list) {
        if (list.isEmpty()) return null;
        Map<LocalDate, int[]> byDay = new TreeMap<>(Comparator.reverseOrder());
        for (MealDTO m : list) { int[] t = byDay.computeIfAbsent(m.getDate(), k -> new int[3]); t[0] += m.getProtein(); t[1] += m.getKcal(); t[2]++; }
        StringBuilder b = new StringBuilder();
        byDay.forEach((d, t) -> b.append(d.format(MD)).append(" 蛋白质 ").append(t[0]).append(" g · ").append(t[1]).append(" kcal · ").append(t[2]).append(" 餐\n"));
        return b.toString();
    }

    static String bodySummary(List<BodyDayDTO> list) {
        if (list.isEmpty()) return null;
        StringBuilder b = new StringBuilder();
        list.stream().sorted(Comparator.comparing(BodyDayDTO::getDate).reversed()).forEach(d -> {
            List<String> f = new ArrayList<>();
            if (d.getWeight() != null) f.add("体重 " + NumberUtils.plain(d.getWeight()) + " kg");
            if (d.getBf() != null) f.add("体脂 " + NumberUtils.plain(d.getBf()) + "%");
            if (d.getWaist() != null) f.add("腰围 " + NumberUtils.plain(d.getWaist()));
            if (d.getSleep() != null) f.add("睡眠 " + NumberUtils.plain(d.getSleep()) + " h");
            if (d.getSteps() != null) f.add("步数 " + d.getSteps());
            if (d.getCardio() != null && d.getCardio() > 0) f.add("有氧 " + d.getCardio() + " 分钟");
            if (d.getPain() != null && !d.getPain().isEmpty()) f.add("不适 " + String.join("、", d.getPain()));
            if (!f.isEmpty()) b.append(d.getDate().format(MD)).append(' ').append(String.join(" · ", f)).append('\n');
        });
        return b.isEmpty() ? null : b.toString();
    }
}
