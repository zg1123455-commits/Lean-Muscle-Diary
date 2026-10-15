package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.admin.ConfigItemVO;

import java.util.List;

/** 系统参数（sys_config，值为 JSON）。后台修改后所有实例 1 秒内生效。 */
public interface ConfigService {
    /** 原始 JSON 文本，没有返回 null */
    String get(String key);

    /** 解析成指定类型，没有或格式不对返回 def */
    <T> T get(String key, Class<T> type, T def);

    void set(String key, String jsonValue, String remark, long operatorId);

    List<ConfigItemVO> list();
}
