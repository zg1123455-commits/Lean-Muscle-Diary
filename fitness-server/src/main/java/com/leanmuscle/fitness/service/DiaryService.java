package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.DiaryDTO;

import java.util.List;

/** 手记 */
public interface DiaryService {
    /** clientId 幂等：已存在时整条更新（改正文、补 AI 整理结果） */
    void save(long userId, DiaryDTO dto);

    void delete(long userId, String clientId);

    List<DiaryDTO> list(long userId, int days);

    void deleteByUser(long userId);
}
