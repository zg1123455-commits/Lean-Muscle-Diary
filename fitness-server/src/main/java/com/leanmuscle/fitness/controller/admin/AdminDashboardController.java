package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.DashboardService;
import com.leanmuscle.fitness.vo.admin.DashboardVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 后台：数据看板 */
@RestController
@RequestMapping("/admin/api/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {
    private final DashboardService dashboardService;

    @RequirePermission("dashboard:read")
    @GetMapping
    public Result<DashboardVO> overview() {
        return Result.ok(dashboardService.overview());
    }
}
