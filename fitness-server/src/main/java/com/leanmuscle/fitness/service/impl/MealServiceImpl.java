package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.leanmuscle.fitness.common.util.DateUtils;
import com.leanmuscle.fitness.dto.app.MealDTO;
import com.leanmuscle.fitness.entity.Meal;
import com.leanmuscle.fitness.mapper.MealMapper;
import com.leanmuscle.fitness.service.LimitService;
import com.leanmuscle.fitness.service.MealService;
import com.leanmuscle.fitness.vo.admin.NutritionSummaryVO;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MealServiceImpl implements MealService {
    private final MealMapper mealMapper;
    private final LimitService limitService;

    @Override
    public String save(long userId, MealDTO dto) {
        DateUtils.requireRecent(dto.getDate());
        limitService.checkText("text.meal", dto.getText());
        Meal exist = findByClientId(userId, dto.getClientId());
        if (exist != null) { // 同一条记录的估算结果后到（先存「估算中」，AI 返回后再更新）
            exist.setProtein(dto.getProtein());
            exist.setKcal(dto.getKcal());
            exist.setSource(dto.getSource());
            copyMacros(dto, exist);
            mealMapper.updateById(exist);
            return String.valueOf(exist.getId());
        }
        Meal m = new Meal();
        m.setUserId(userId);
        m.setClientId(dto.getClientId());
        m.setMealDate(dto.getDate());
        m.setSlot(dto.getSlot());
        m.setText(dto.getText().strip());
        m.setProtein(dto.getProtein());
        m.setKcal(dto.getKcal());
        m.setSource(dto.getSource());
        copyMacros(dto, m);
        try {
            mealMapper.insert(m);
        } catch (DuplicateKeyException e) {
            return String.valueOf(findByClientId(userId, dto.getClientId()).getId());
        }
        return String.valueOf(m.getId());
    }

    @Override
    public void delete(long userId, String clientId) {
        mealMapper.delete(new LambdaQueryWrapper<Meal>().eq(Meal::getUserId, userId).eq(Meal::getClientId, clientId)); // 不存在视为已删除
    }

    @Override
    public List<MealDTO> list(long userId, int days) {
        return mealMapper.selectList(new LambdaQueryWrapper<Meal>().eq(Meal::getUserId, userId).ge(Meal::getMealDate, DateUtils.startOfLastDays(days))
                        .orderByAsc(Meal::getMealDate).orderByAsc(Meal::getId).last("limit 2000"))
                .stream().map(m -> new MealDTO(String.valueOf(m.getId()), m.getClientId(), m.getMealDate(), m.getSlot(), m.getText(), m.getProtein(), m.getKcal(), m.getSource(), m.getFat(), m.getCarb(), m.getFiber())).toList();
    }

    @Override
    public NutritionSummaryVO summary(long userId) {
        List<MealDTO> l = list(userId, 30);
        int days = new HashSet<>(l.stream().map(MealDTO::getDate).toList()).size();
        int avg = days == 0 ? 0 : (int) Math.round(l.stream().mapToInt(MealDTO::getProtein).sum() / (double) days);
        return new NutritionSummaryVO(l.size(), days, avg,
                l.stream().skip(Math.max(0, l.size() - 5)).map(m -> m.getDate() + " " + m.getSlot() + " · " + m.getText() + " · " + m.getProtein() + " g").toList());
    }

    @Override
    public void deleteByUser(long userId) {
        mealMapper.delete(new LambdaQueryWrapper<Meal>().eq(Meal::getUserId, userId));
    }

    private Meal findByClientId(long userId, String clientId) {
        return mealMapper.selectOne(new LambdaQueryWrapper<Meal>().eq(Meal::getUserId, userId).eq(Meal::getClientId, clientId));
    }

    /** 脂肪、碳水、膳食纤维（旧版小程序不传，保持为空） */
    private static void copyMacros(MealDTO dto, Meal m) {
        m.setFat(dto.getFat());
        m.setCarb(dto.getCarb());
        m.setFiber(dto.getFiber());
    }
}
