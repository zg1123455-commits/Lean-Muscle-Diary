package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.PhoneBindDTO;
import com.leanmuscle.fitness.dto.app.ProfileUpdateDTO;
import com.leanmuscle.fitness.service.UserService;
import com.leanmuscle.fitness.vo.app.DeletionVO;
import com.leanmuscle.fitness.vo.app.PhoneVO;
import com.leanmuscle.fitness.vo.app.UserProfileVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：个人资料、注销账号 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AppUserController {
    private final UserService userService;

    @GetMapping("/user/profile")
    public Result<UserProfileVO> profile() {
        return Result.ok(userService.getProfile(UserContext.userId()));
    }

    @PutMapping("/user/profile")
    public Result<Void> updateProfile(@RequestBody @Valid ProfileUpdateDTO dto) {
        userService.updateProfile(UserContext.userId(), dto);
        return Result.ok();
    }

    /** 手机号快捷登录：小程序 getPhoneNumber 拿到的 code 换手机号并绑定 */
    @PostMapping("/user/phone")
    public Result<PhoneVO> bindPhone(@RequestBody @Valid PhoneBindDTO dto) {
        return Result.ok(new PhoneVO(userService.bindPhone(UserContext.userId(), dto.getCode())));
    }

    /** 申请注销：进入冷静期，期满删除全部云端数据；冷静期内登录即撤销 */
    @PostMapping("/account/deletion")
    public Result<DeletionVO> requestDeletion() {
        return Result.ok(new DeletionVO(userService.requestDeletion(UserContext.userId())));
    }
}
