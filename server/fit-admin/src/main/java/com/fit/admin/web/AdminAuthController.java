package com.fit.admin.web;

import com.fit.admin.internal.AdminAuthService;
import com.fit.admin.security.Audit;
import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.common.web.ClientIp;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/api/auth")
public class AdminAuthController {
    private final AdminAuthService auth;

    public AdminAuthController(AdminAuthService auth) {
        this.auth = auth;
    }

    public record LoginReq(@NotBlank @Size(max = 32) String username, @NotBlank @Size(max = 128) String password, @Size(max = 6) String otp) {}

    public record PwdReq(@NotBlank String oldPassword, @NotBlank @Size(max = 128) String newPassword) {}

    public record OtpReq(@NotBlank @Size(min = 6, max = 6) String code) {}

    @PostMapping("/login")
    public ApiResult<AdminAuthService.LoginResult> login(@RequestBody @Valid LoginReq r, HttpServletRequest http) {
        return ApiResult.ok(auth.login(r.username(), r.password(), r.otp(), ClientIp.of(http)));
    }

    @PostMapping("/logout")
    public ApiResult<Void> logout(HttpServletRequest http) {
        String h = http.getHeader("Authorization");
        auth.logout(h != null && h.startsWith("Bearer ") ? h.substring(7) : null);
        return ApiResult.ok();
    }

    @GetMapping("/me")
    public ApiResult<AdminAuthService.Me> me() {
        return ApiResult.ok(auth.me(CurrentUser.adminIdOrNull()));
    }

    @Audit("修改自己的密码")
    @PostMapping("/password")
    public ApiResult<Void> password(@RequestBody @Valid PwdReq r) {
        auth.changePassword(CurrentUser.adminIdOrNull(), r.oldPassword(), r.newPassword());
        return ApiResult.ok();
    }

    @PostMapping("/totp/setup")
    public ApiResult<Map<String, String>> totpSetup() {
        return ApiResult.ok(Map.of("uri", auth.totpSetup(CurrentUser.adminIdOrNull())));
    }

    @Audit("开启二次验证")
    @PostMapping("/totp/confirm")
    public ApiResult<Void> totpConfirm(@RequestBody @Valid OtpReq r) {
        auth.totpConfirm(CurrentUser.adminIdOrNull(), r.code());
        return ApiResult.ok();
    }
}
