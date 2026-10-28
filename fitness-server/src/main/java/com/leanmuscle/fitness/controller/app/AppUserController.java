package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.ProfileUpdateDTO;
import com.leanmuscle.fitness.dto.app.WeRunDTO;
import com.leanmuscle.fitness.service.UserService;
import com.leanmuscle.fitness.service.WeRunService;
import com.leanmuscle.fitness.vo.app.DeletionVO;
import com.leanmuscle.fitness.vo.app.UserProfileVO;
import com.leanmuscle.fitness.vo.app.WeRunVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：个人资料、微信运动步数、注销账号 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AppUserController {
    private final UserService userService;
    private final WeRunService weRunService;

    @GetMapping("/user/profile")
    public Result<UserProfileVO> profile() {
        return Result.ok(userService.getProfile(UserContext.userId()));
    }

    @PutMapping("/user/profile")
    public Result<Void> updateProfile(@RequestBody @Valid ProfileUpdateDTO dto) {
        userService.updateProfile(UserContext.userId(), dto);
        return Result.ok();
    }

    /** 微信运动：解密 wx.getWeRunData 的步数（session_key 只在本次请求里用，不保存） */
    @PostMapping("/werun")
    public Result<WeRunVO> weRun(@RequestBody @Valid WeRunDTO dto) {
        return Result.ok(weRunService.decrypt(UserContext.userId(), dto));
    }

    /** 申请注销：进入冷静期，期满删除全部云端数据；冷静期内登录即撤销 */
    @PostMapping("/account/deletion")
    public Result<DeletionVO> requestDeletion() {
        return Result.ok(new DeletionVO(userService.requestDeletion(UserContext.userId())));
    }
}
