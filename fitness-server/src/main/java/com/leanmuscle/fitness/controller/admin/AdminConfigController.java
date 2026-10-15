package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.ConfigUpdateDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.ConfigService;
import com.leanmuscle.fitness.vo.admin.ConfigItemVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 后台：系统参数与边界值 */
@RestController
@RequestMapping("/admin/api/configs")
@RequiredArgsConstructor
public class AdminConfigController {
    private final ConfigService configService;

    @RequirePermission("config:read")
    @GetMapping
    public Result<List<ConfigItemVO>> list() {
        return Result.ok(configService.list());
    }

    @RequirePermission("config:write")
    @OperationLog("修改系统参数")
    @PutMapping("/{key}")
    public Result<Void> update(@PathVariable String key, @RequestBody @Valid ConfigUpdateDTO dto) {
        configService.set(key, dto.getValue(), dto.getRemark(), UserContext.adminId());
        return Result.ok();
    }
}
