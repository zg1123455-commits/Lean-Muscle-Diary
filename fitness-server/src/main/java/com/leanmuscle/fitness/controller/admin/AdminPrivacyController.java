package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.PrivacyPolicyDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.PrivacyService;
import com.leanmuscle.fitness.vo.admin.PrivacyConsentVO;
import com.leanmuscle.fitness.vo.admin.PrivacyPolicyVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 后台：隐私协议版本、用户同意记录 */
@RestController
@RequestMapping("/admin/api/privacy")
@RequiredArgsConstructor
public class AdminPrivacyController {
    private final PrivacyService privacyService;

    @RequirePermission("privacy:read")
    @GetMapping("/policies")
    public Result<List<PrivacyPolicyVO>> listPolicies() {
        return Result.ok(privacyService.listPolicies());
    }

    @RequirePermission("privacy:write")
    @OperationLog("发布新版隐私协议")
    @PostMapping("/policies")
    public Result<Void> publish(@RequestBody PrivacyPolicyDTO dto) {
        privacyService.publish(dto, UserContext.adminId());
        return Result.ok();
    }

    @RequirePermission("privacy:read")
    @GetMapping("/consents")
    public Result<PageResult<PrivacyConsentVO>> pageConsents(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                             @RequestParam(required = false) Long userId) {
        return Result.ok(privacyService.pageConsents(page, size, userId));
    }
}
