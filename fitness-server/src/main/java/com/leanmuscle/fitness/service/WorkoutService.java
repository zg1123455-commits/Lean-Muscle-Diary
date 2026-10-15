package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.WorkoutDTO;
import com.leanmuscle.fitness.vo.admin.TrainingSummaryVO;

import java.util.List;

/** 训练记录 */
public interface WorkoutService {
    /** 按 clientId「有则整体更新、无则新增」，返回服务端 ID（网络重试、离线补传不会重复记录） */
    String save(long userId, WorkoutDTO dto);

    /** 按 clientId 删除，不存在视为已删除 */
    void delete(long userId, String clientId);

    /** 最近 days 天的训练（含每组） */
    List<WorkoutDTO> list(long userId, int days);

    TrainingSummaryVO summary(long userId);

    void deleteByUser(long userId);
}
