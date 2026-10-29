package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.DateUtils;
import com.leanmuscle.fitness.dto.app.WorkoutDTO;
import com.leanmuscle.fitness.entity.Workout;
import com.leanmuscle.fitness.entity.WorkoutSet;
import com.leanmuscle.fitness.mapper.WorkoutMapper;
import com.leanmuscle.fitness.mapper.WorkoutSetMapper;
import com.leanmuscle.fitness.service.LimitService;
import com.leanmuscle.fitness.service.WorkoutService;
import com.leanmuscle.fitness.vo.admin.TrainingSummaryVO;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class WorkoutServiceImpl implements WorkoutService {
    private static final Set<String> FEELS = Set.of("", "轻松", "刚好", "力竭");
    private final WorkoutMapper workoutMapper;
    private final WorkoutSetMapper workoutSetMapper;
    private final LimitService limitService;

    @Override
    @Transactional
    public String save(long userId, WorkoutDTO dto) {
        DateUtils.requireRecent(dto.getDate());
        Workout exist = findByClientId(userId, dto.getClientId());
        if (exist != null) { // 同一次训练再提交 = 整体更新（练完又加了组、删掉某个动作）
            fillFromDto(exist, dto);
            workoutMapper.updateById(exist);
            workoutSetMapper.delete(new LambdaQueryWrapper<WorkoutSet>().eq(WorkoutSet::getWorkoutId, exist.getId()));
            insertSets(userId, exist.getId(), dto);
            return String.valueOf(exist.getId());
        }
        Workout w = new Workout();
        w.setUserId(userId);
        w.setClientId(dto.getClientId());
        fillFromDto(w, dto);
        try {
            workoutMapper.insert(w);
        } catch (DuplicateKeyException e) { // 并发重复提交
            return String.valueOf(findByClientId(userId, dto.getClientId()).getId());
        }
        insertSets(userId, w.getId(), dto);
        return String.valueOf(w.getId());
    }

    @Override
    @Transactional
    public void delete(long userId, String clientId) {
        Workout w = findByClientId(userId, clientId);
        if (w == null) return;
        workoutSetMapper.delete(new LambdaQueryWrapper<WorkoutSet>().eq(WorkoutSet::getWorkoutId, w.getId()));
        workoutMapper.deleteById(w.getId());
    }

    @Override
    public List<WorkoutDTO> list(long userId, int days) {
        List<Workout> ws = workoutMapper.selectList(new LambdaQueryWrapper<Workout>().eq(Workout::getUserId, userId).ge(Workout::getWorkDate, DateUtils.startOfLastDays(days))
                .orderByDesc(Workout::getWorkDate).orderByDesc(Workout::getId).last("limit 500"));
        if (ws.isEmpty()) return List.of();
        Map<Long, List<WorkoutSet>> setsByWorkout = new HashMap<>();
        workoutSetMapper.selectList(new LambdaQueryWrapper<WorkoutSet>().in(WorkoutSet::getWorkoutId, ws.stream().map(Workout::getId).toList())
                        .orderByAsc(WorkoutSet::getExSeq).orderByAsc(WorkoutSet::getSetNo))
                .forEach(s -> setsByWorkout.computeIfAbsent(s.getWorkoutId(), k -> new ArrayList<>()).add(s));
        List<WorkoutDTO> out = new ArrayList<>();
        for (Workout w : ws) {
            Map<Integer, WorkoutDTO.Exercise> exercises = new LinkedHashMap<>();
            for (WorkoutSet s : setsByWorkout.getOrDefault(w.getId(), List.of())) {
                WorkoutDTO.Exercise e = exercises.computeIfAbsent(s.getExSeq(),
                        k -> new WorkoutDTO.Exercise(s.getExercise(), s.getLo(), s.getHi(), Boolean.TRUE.equals(s.getBig()), new ArrayList<>()));
                if (s.getSetNo() > 0) e.getSets().add(new WorkoutDTO.SetItem(s.getWeight(), s.getReps(), s.getFeel()));
            }
            out.add(new WorkoutDTO(String.valueOf(w.getId()), w.getClientId(), w.getWorkDate(), w.getDayName(), w.getPlanIndex(), w.getKcal(),
                    w.getDurationMin(), new ArrayList<>(exercises.values())));
        }
        return out;
    }

    @Override
    public TrainingSummaryVO summary(long userId) {
        long all = workoutMapper.selectCount(new LambdaQueryWrapper<Workout>().eq(Workout::getUserId, userId));
        long recent30 = workoutMapper.selectCount(new LambdaQueryWrapper<Workout>().eq(Workout::getUserId, userId).ge(Workout::getWorkDate, DateUtils.startOfLastDays(30)));
        List<Workout> last = workoutMapper.selectList(new LambdaQueryWrapper<Workout>().eq(Workout::getUserId, userId).orderByDesc(Workout::getWorkDate).last("limit 5"));
        return new TrainingSummaryVO(all, recent30, last.isEmpty() ? null : last.get(0).getWorkDate(),
                last.stream().map(w -> w.getWorkDate() + " " + w.getDayName() + "日 · " + w.getSetsCount() + " 组 · 容量 " + w.getVolume() + " kg").toList());
    }

    @Override
    public void deleteByUser(long userId) {
        workoutSetMapper.delete(new LambdaQueryWrapper<WorkoutSet>().eq(WorkoutSet::getUserId, userId));
        workoutMapper.delete(new LambdaQueryWrapper<Workout>().eq(Workout::getUserId, userId));
    }

    private Workout findByClientId(long userId, String clientId) {
        return workoutMapper.selectOne(new LambdaQueryWrapper<Workout>().eq(Workout::getUserId, userId).eq(Workout::getClientId, clientId));
    }

    /** 校验每组数值，计算总容量、总组数 */
    private void fillFromDto(Workout w, WorkoutDTO d) {
        double volume = 0;
        int sets = 0;
        for (WorkoutDTO.Exercise e : d.getExercises()) {
            if (e.getLo() > e.getHi()) throw new BizException(ErrorCode.BAD_REQUEST, "次数区间不对");
            for (WorkoutDTO.SetItem s : e.getSets()) {
                limitService.checkNumber("workout.weight", s.getW());
                limitService.checkNumber("workout.reps", s.getR());
                if (s.getF() != null && !FEELS.contains(s.getF())) throw new BizException(ErrorCode.BAD_REQUEST, "感受只能是 轻松 / 刚好 / 力竭");
                volume += s.getW() * s.getR();
                sets++;
            }
        }
        w.setWorkDate(d.getDate());
        w.setDayName(d.getDayName());
        w.setPlanIndex(d.getPlanIndex());
        w.setVolume((int) Math.round(volume));
        w.setKcal(d.getKcal());
        w.setDurationMin(d.getDurationMin());
        w.setSetsCount(sets);
    }

    /** 每个动作至少写一行（set_no=0 表示「这个动作在这次训练里，但没有做组」，用于补录） */
    private void insertSets(long userId, long workoutId, WorkoutDTO d) {
        int seq = 0;
        for (WorkoutDTO.Exercise e : d.getExercises()) {
            seq++;
            if (e.getSets().isEmpty()) {
                workoutSetMapper.insert(toSetRow(userId, workoutId, e, seq, 0, null));
                continue;
            }
            int no = 0;
            for (WorkoutDTO.SetItem s : e.getSets()) workoutSetMapper.insert(toSetRow(userId, workoutId, e, seq, ++no, s));
        }
    }

    private static WorkoutSet toSetRow(long userId, long workoutId, WorkoutDTO.Exercise e, int seq, int no, WorkoutDTO.SetItem s) {
        WorkoutSet r = new WorkoutSet();
        r.setWorkoutId(workoutId);
        r.setUserId(userId);
        r.setExercise(e.getName().strip());
        r.setExSeq(seq);
        r.setLo(e.getLo());
        r.setHi(e.getHi());
        r.setBig(e.isBig());
        r.setSetNo(no);
        r.setWeight(s == null ? 0 : Math.round(s.getW() * 100) / 100.0);
        r.setReps(s == null ? 0 : s.getR());
        r.setFeel(s == null || s.getF() == null || s.getF().isEmpty() ? null : s.getF());
        return r;
    }
}
