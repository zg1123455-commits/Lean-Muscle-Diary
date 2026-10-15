package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.common.util.IpUtils;
import com.leanmuscle.fitness.dto.admin.AdminLoginDTO;
import com.leanmuscle.fitness.dto.admin.ChangePasswordDTO;
import com.leanmuscle.fitness.dto.admin.TotpConfirmDTO;
import com.leanmuscle.fitness.security.AdminAuthFilter;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.service.AdminAuthService;
import com.leanmuscle.fitness.vo.admin.AdminLoginVO;
import com.leanmuscle.fitness.vo.admin.AdminProfileVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** 后台：登录、退出、当前账号、改密码、二次验证（登录后都能用，不需要权限点） */
@RestController
@RequestMapping("/admin/api/auth")
@RequiredArgsConstructor
public class AdminAuthController {
    private final AdminAuthService adminAuthService;

    @PostMapping("/login")
    public Result<AdminLoginVO> login(@RequestBody @Valid AdminLoginDTO dto, HttpServletRequest request) {
        return Result.ok(adminAuthService.login(dto.getUsername(), dto.getPassword(), dto.getOtp(), IpUtils.of(request)));
    }

    @PostMapping("/logout")
    public Result<Void> logout(HttpServletRequest request) {
        adminAuthService.logout(AdminAuthFilter.bearerToken(request));
        return Result.ok();
    }

    @GetMapping("/me")
    public Result<AdminProfileVO> me() {
        return Result.ok(adminAuthService.getProfile(UserContext.adminId()));
    }

    @OperationLog("修改自己的密码")
    @PostMapping("/password")
    public Result<Void> changePassword(@RequestBody @Valid ChangePasswordDTO dto) {
        adminAuthService.changePassword(UserContext.adminId(), dto.getOldPassword(), dto.getNewPassword());
        return Result.ok();
    }

    @PostMapping("/totp/setup")
    public Result<Map<String, String>> totpSetup() {
        return Result.ok(Map.of("uri", adminAuthService.totpSetup(UserContext.adminId())));
    }

    @OperationLog("开启二次验证")
    @PostMapping("/totp/confirm")
    public Result<Void> totpConfirm(@RequestBody @Valid TotpConfirmDTO dto) {
        adminAuthService.totpConfirm(UserContext.adminId(), dto.getCode());
        return Result.ok();
    }
}
