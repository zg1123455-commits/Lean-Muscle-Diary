package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.app.BootstrapVO;

/** 小程序启动配置：协议版本与地址、功能开关、边界值、免费 AI 次数、默认参数 */
public interface BootstrapService {
    BootstrapVO bootstrap();
}
