package com.fit.config.api;

import java.util.List;
import java.util.Map;

/** 功能开关：可整体关闭、按比例灰度、按用户白名单开放。 */
public interface FeatureApi {
    boolean enabled(String code, Long userId);

    /** 给某个用户的全部开关结果（启动配置用） */
    Map<String, Boolean> snapshot(Long userId);

    List<Flag> list();

    void save(Flag flag, long operatorId);

    record Flag(String code, String name, boolean enabled, int rolloutPercent, List<Long> whitelist, String remark) {}
}
