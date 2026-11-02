package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.service.AnalyticsService;
import com.leanmuscle.fitness.service.DashboardService;
import com.leanmuscle.fitness.vo.admin.AnalyticsVO;
import com.leanmuscle.fitness.vo.admin.DashboardVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 后台：数据看板 */
@RestController
@RequestMapping("/admin/api/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {
    private final DashboardService dashboardService;
    private final AnalyticsService analyticsService;

    @RequirePermission("dashboard:read")
    @GetMapping
    public Result<DashboardVO> overview() {
        return Result.ok(dashboardService.overview());
    }

    /** 用户分析图表：days 只能是 7 / 30 / 90 */
    @RequirePermission("dashboard:read")
    @GetMapping("/analytics")
    public Result<AnalyticsVO> analytics(@RequestParam(defaultValue = "30") int days) {
        if (days != 7 && days != 30 && days != 90) throw BizException.of(ErrorCode.BAD_REQUEST);
        return Result.ok(analyticsService.analytics(days));
    }
}
