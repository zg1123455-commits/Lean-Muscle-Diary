package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.MealDTO;
import com.leanmuscle.fitness.vo.admin.NutritionSummaryVO;

import java.util.List;

/** 饮食记录 */
public interface MealService {
    /** clientId 幂等：已存在时只更新估算结果（蛋白质、热量、来源） */
    String save(long userId, MealDTO dto);

    void delete(long userId, String clientId);

    List<MealDTO> list(long userId, int days);

    NutritionSummaryVO summary(long userId);

    void deleteByUser(long userId);
}
