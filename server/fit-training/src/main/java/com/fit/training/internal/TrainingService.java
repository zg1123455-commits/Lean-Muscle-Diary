package com.fit.training.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.event.UserDeletedEvent;
import com.fit.common.limits.Limits;
import com.fit.common.util.Dates;
import com.fit.training.api.TrainingApi;
import com.fit.training.api.WorkoutDto;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class TrainingService implements TrainingApi {
    private final Mappers.WorkoutMapper workouts;
    private final Mappers.SetMapper sets;
    private final Limits limits;

    public TrainingService(Mappers.WorkoutMapper workouts, Mappers.SetMapper sets, Limits limits) {
        this.workouts = workouts;
        this.sets = sets;
        this.limits = limits;
    }

    /**
     * 保存一次训练：按 clientId「有则整体更新、无则新增」。
     * 网络重试、离线补传不会重复记录；练完后又加了组、删掉某个动作，再提交一次即可。
     */
    @Transactional
    public String save(long userId, WorkoutDto d) {
        Dates.check(d.date());
        Entities.Workout exist = workouts.selectOne(new QueryWrapper<Entities.Workout>().eq("user_id", userId).eq("client_id", d.clientId()));
        if (exist != null) {
            update(userId, exist.getId(), d);
            return String.valueOf(exist.getId());
        }
        Entities.Workout w = new Entities.Workout();
        w.userId = userId;
        w.clientId = d.clientId();
        fill(w, d);
        try {
            workouts.insert(w);
        } catch (DuplicateKeyException e) {
            return String.valueOf(workouts.selectOne(new QueryWrapper<Entities.Workout>().eq("user_id", userId).eq("client_id", d.clientId())).getId());
        }
        insertSets(userId, w.getId(), d);
        return String.valueOf(w.getId());
    }

    /** 修改（删掉其中某个动作、补录调整）：整体替换动作和组 */
    @Transactional
    public void update(long userId, long id, WorkoutDto d) {
        Entities.Workout w = own(userId, id);
        Dates.check(d.date());
        fill(w, d);
        workouts.updateById(w);
        sets.delete(new QueryWrapper<Entities.WorkoutSet>().eq("workout_id", id));
        insertSets(userId, id, d);
    }

    /** 按客户端 ID 删除（离线时手机上还没有服务端 ID）；不存在视为已删除 */
    @Transactional
    public void delete(long userId, String clientId) {
        Entities.Workout w = workouts.selectOne(new QueryWrapper<Entities.Workout>().eq("user_id", userId).eq("client_id", clientId));
        if (w == null) return;
        sets.delete(new QueryWrapper<Entities.WorkoutSet>().eq("workout_id", w.getId()));
        workouts.deleteById(w.getId());
    }

    public List<WorkoutDto> list(long userId, int days) {
        List<Entities.Workout> ws = workouts.selectList(new QueryWrapper<Entities.Workout>().eq("user_id", userId).ge("work_date", Dates.since(days))
                .orderByDesc("work_date").orderByDesc("id").last("limit 500"));
        if (ws.isEmpty()) return List.of();
        Map<Long, List<Entities.WorkoutSet>> byW = new HashMap<>();
        sets.selectList(new QueryWrapper<Entities.WorkoutSet>().in("workout_id", ws.stream().map(Entities.Workout::getId).toList()).orderByAsc("ex_seq").orderByAsc("set_no"))
                .forEach(s -> byW.computeIfAbsent(s.workoutId, k -> new ArrayList<>()).add(s));
        List<WorkoutDto> out = new ArrayList<>();
        for (Entities.Workout w : ws) {
            Map<Integer, WorkoutDto.Exercise> ex = new LinkedHashMap<>();
            Map<Integer, List<WorkoutDto.SetDto>> exSets = new LinkedHashMap<>();
            for (Entities.WorkoutSet s : byW.getOrDefault(w.getId(), List.of())) {
                ex.putIfAbsent(s.exSeq, new WorkoutDto.Exercise(s.exercise, s.lo, s.hi, Boolean.TRUE.equals(s.big), null));
                if (s.setNo > 0) exSets.computeIfAbsent(s.exSeq, k -> new ArrayList<>()).add(new WorkoutDto.SetDto(s.weight, s.reps, s.feel));
            }
            List<WorkoutDto.Exercise> list = ex.entrySet().stream().map(e -> new WorkoutDto.Exercise(e.getValue().name(), e.getValue().lo(), e.getValue().hi(),
                    e.getValue().big(), exSets.getOrDefault(e.getKey(), List.of()))).toList();
            out.add(new WorkoutDto(String.valueOf(w.getId()), w.clientId, w.workDate, w.dayName, w.planIndex, w.kcal, w.durationMin, list));
        }
        return out;
    }

    private void fill(Entities.Workout w, WorkoutDto d) {
        double vol = 0;
        int n = 0;
        for (WorkoutDto.Exercise e : d.exercises()) {
            if (e.lo() > e.hi()) throw new BizException(ErrorCode.BAD_REQUEST, "次数区间不对");
            for (WorkoutDto.SetDto s : e.sets()) {
                limits.checkNumber("workout.weight", s.w());
                limits.checkNumber("workout.reps", s.r());
                if (s.f() != null && !Set.of("", "轻松", "刚好", "力竭").contains(s.f())) throw new BizException(ErrorCode.BAD_REQUEST, "感受只能是 轻松 / 刚好 / 力竭");
                vol += s.w() * s.r();
                n++;
            }
        }
        w.workDate = d.date();
        w.dayName = d.dayName();
        w.planIndex = d.planIndex();
        w.volume = (int) Math.round(vol);
        w.kcal = d.kcal();
        w.durationMin = d.durationMin();
        w.setsCount = n;
    }

    /** 每个动作至少写一行（set_no=0 表示「这个动作在这次训练里，但没有做组」，用于补录） */
    private void insertSets(long userId, long workoutId, WorkoutDto d) {
        int seq = 0;
        for (WorkoutDto.Exercise e : d.exercises()) {
            seq++;
            if (e.sets().isEmpty()) { sets.insert(row(userId, workoutId, e, seq, 0, null)); continue; }
            int no = 0;
            for (WorkoutDto.SetDto s : e.sets()) sets.insert(row(userId, workoutId, e, seq, ++no, s));
        }
    }

    private static Entities.WorkoutSet row(long userId, long workoutId, WorkoutDto.Exercise e, int seq, int no, WorkoutDto.SetDto s) {
        Entities.WorkoutSet r = new Entities.WorkoutSet();
        r.workoutId = workoutId;
        r.userId = userId;
        r.exercise = e.name().strip();
        r.exSeq = seq;
        r.lo = e.lo();
        r.hi = e.hi();
        r.big = e.big();
        r.setNo = no;
        r.weight = s == null ? 0 : Math.round(s.w() * 100) / 100.0;
        r.reps = s == null ? 0 : s.r();
        r.feel = s == null || s.f() == null || s.f().isEmpty() ? null : s.f();
        return r;
    }

    private Entities.Workout own(long userId, long id) {
        Entities.Workout w = workouts.selectById(id);
        if (w == null || w.userId != userId) throw BizException.of(ErrorCode.NOT_FOUND);
        return w;
    }

    @Override
    public Summary summary(long userId) {
        long all = workouts.selectCount(new QueryWrapper<Entities.Workout>().eq("user_id", userId));
        long m = workouts.selectCount(new QueryWrapper<Entities.Workout>().eq("user_id", userId).ge("work_date", Dates.since(30)));
        List<Entities.Workout> last = workouts.selectList(new QueryWrapper<Entities.Workout>().eq("user_id", userId).orderByDesc("work_date").last("limit 5"));
        return new Summary(all, m, last.isEmpty() ? null : last.get(0).workDate,
                last.stream().map(w -> w.workDate + " " + w.dayName + "日 · " + w.setsCount + " 组 · 容量 " + w.volume + " kg").toList());
    }

    @EventListener
    public void onUserDeleted(UserDeletedEvent e) {
        sets.delete(new QueryWrapper<Entities.WorkoutSet>().eq("user_id", e.userId()));
        workouts.delete(new QueryWrapper<Entities.Workout>().eq("user_id", e.userId()));
    }
}
