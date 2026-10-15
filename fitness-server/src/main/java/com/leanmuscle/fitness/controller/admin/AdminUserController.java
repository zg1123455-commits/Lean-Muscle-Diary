package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.constant.UserStatus;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.DashboardService;
import com.leanmuscle.fitness.service.UserService;
import com.leanmuscle.fitness.vo.admin.AppUserVO;
import com.leanmuscle.fitness.vo.admin.UserOverviewVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 后台：小程序用户管理 */
@RestController
@RequestMapping("/admin/api/users")
@RequiredArgsConstructor
public class AdminUserController {
    private final UserService userService;
    private final DashboardService dashboardService;

    @RequirePermission("user:read")
    @GetMapping
    public Result<PageResult<AppUserVO>> page(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                              @RequestParam(required = false) String keyword, @RequestParam(required = false) Integer status) {
        return Result.ok(userService.page(page, size, keyword, status));
    }

    /** 训练 / 饮食 / 身体概况属于健康类个人信息，查看即记审计 */
    @RequirePermission("user:read")
    @OperationLog("查看用户健康数据概况")
    @GetMapping("/{id}/overview")
    public Result<UserOverviewVO> overview(@PathVariable long id) {
        return Result.ok(dashboardService.userOverview(id));
    }

    @RequirePermission("user:write")
    @OperationLog("封禁用户")
    @PostMapping("/{id}/ban")
    public Result<Void> ban(@PathVariable long id) {
        userService.setStatus(id, UserStatus.BANNED);
        return Result.ok();
    }

    @RequirePermission("user:write")
    @OperationLog("解封用户")
    @PostMapping("/{id}/unban")
    public Result<Void> unban(@PathVariable long id) {
        userService.setStatus(id, UserStatus.NORMAL);
        return Result.ok();
    }
}
