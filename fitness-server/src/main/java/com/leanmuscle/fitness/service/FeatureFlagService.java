package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.admin.FeatureFlagDTO;

import java.util.List;
import java.util.Map;

/** 功能开关：整体关闭、按比例灰度、按用户白名单开放 */
public interface FeatureFlagService {
    boolean isEnabled(String code, Long userId);

    /** 某个用户的全部开关结果 */
    Map<String, Boolean> snapshot(Long userId);

    List<FeatureFlagDTO> list();

    void save(FeatureFlagDTO dto, long operatorId);
}
