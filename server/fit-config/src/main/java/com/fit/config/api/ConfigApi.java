package com.fit.config.api;

import java.util.List;
import java.util.Map;

/** 系统参数（键值，值为 JSON 文本）。后台修改后所有实例在 1 秒内生效。 */
public interface ConfigApi {
    String get(String key);

    <T> T get(String key, Class<T> type, T def);

    void set(String key, String jsonValue, String remark, long operatorId);

    List<ConfigItem> list();

    record ConfigItem(String key, String value, String remark, String updatedAt) {}

    /** 下发给小程序的边界值表 */
    Map<String, Object> publicLimits();
}
