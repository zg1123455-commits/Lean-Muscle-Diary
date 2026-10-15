package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.FeatureFlagDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.FeatureFlagService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 后台：功能开关 */
@RestController
@RequestMapping("/admin/api/flags")
@RequiredArgsConstructor
public class AdminFeatureFlagController {
    private final FeatureFlagService featureFlagService;

    @RequirePermission("config:read")
    @GetMapping
    public Result<List<FeatureFlagDTO>> list() {
        return Result.ok(featureFlagService.list());
    }

    @RequirePermission("flag:write")
    @OperationLog("修改功能开关")
    @PutMapping
    public Result<Void> save(@RequestBody FeatureFlagDTO dto) {
        featureFlagService.save(dto, UserContext.adminId());
        return Result.ok();
    }
}
