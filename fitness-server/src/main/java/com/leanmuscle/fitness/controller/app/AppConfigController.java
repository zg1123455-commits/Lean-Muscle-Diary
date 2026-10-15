package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.service.BootstrapService;
import com.leanmuscle.fitness.vo.app.BootstrapVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 小程序：启动配置（公开接口，不需要登录） */
@RestController
@RequestMapping("/api/config")
@RequiredArgsConstructor
public class AppConfigController {
    private final BootstrapService bootstrapService;

    @GetMapping("/bootstrap")
    public Result<BootstrapVO> bootstrap() {
        return Result.ok(bootstrapService.bootstrap());
    }
}
