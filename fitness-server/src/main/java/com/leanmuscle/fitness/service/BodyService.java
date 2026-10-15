package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.BodyDayDTO;
import com.leanmuscle.fitness.vo.admin.BodySummaryVO;

import java.util.List;

/** 身体数据（每天一条） */
public interface BodyService {
    /** 某天整份覆盖写入；每个数值按后台配置的边界值校验 */
    void save(long userId, BodyDayDTO dto);

    List<BodyDayDTO> list(long userId, int days);

    BodySummaryVO summary(long userId);

    void deleteByUser(long userId);
}
