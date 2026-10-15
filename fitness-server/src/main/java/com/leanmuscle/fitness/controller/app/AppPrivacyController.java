package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.common.util.IpUtils;
import com.leanmuscle.fitness.dto.app.PrivacyAgreeDTO;
import com.leanmuscle.fitness.dto.app.PrivacyRevokeDTO;
import com.leanmuscle.fitness.service.PrivacyService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：同意 / 撤回隐私协议 */
@RestController
@RequestMapping("/api/privacy/consents")
@RequiredArgsConstructor
public class AppPrivacyController {
    private final PrivacyService privacyService;

    @PostMapping
    public Result<Void> agree(@RequestBody @Valid PrivacyAgreeDTO dto, HttpServletRequest request) {
        privacyService.agree(UserContext.userId(), dto.getPolicyVersion(), dto.getScope(), IpUtils.of(request), request.getHeader("User-Agent"));
        return Result.ok();
    }

    @PostMapping("/revoke")
    public Result<Void> revoke(@RequestBody @Valid PrivacyRevokeDTO dto) {
        privacyService.revoke(UserContext.userId(), dto.getScope());
        return Result.ok();
    }
}
