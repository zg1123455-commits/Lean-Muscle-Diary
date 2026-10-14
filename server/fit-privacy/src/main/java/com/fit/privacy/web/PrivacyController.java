package com.fit.privacy.web;

import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.common.web.ClientIp;
import com.fit.privacy.internal.PrivacyService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/privacy/consents")
public class PrivacyController {
    private final PrivacyService privacy;

    public PrivacyController(PrivacyService privacy) {
        this.privacy = privacy;
    }

    public record AgreeReq(@Min(1) @Max(10000) int policyVersion, @NotBlank String scope) {}

    public record RevokeReq(@NotBlank String scope) {}

    @PostMapping
    public ApiResult<Void> agree(@RequestBody @Valid AgreeReq req, HttpServletRequest http) {
        privacy.agree(CurrentUser.userId(), req.policyVersion(), req.scope(), ClientIp.of(http), http.getHeader("User-Agent"));
        return ApiResult.ok();
    }

    @PostMapping("/revoke")
    public ApiResult<Void> revoke(@RequestBody @Valid RevokeReq req) {
        privacy.revoke(CurrentUser.userId(), req.scope());
        return ApiResult.ok();
    }
}
