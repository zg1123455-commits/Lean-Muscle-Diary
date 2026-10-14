package com.fit.user.web;

import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.file.api.FileApi;
import com.fit.user.api.UserApi;
import com.fit.user.internal.UserService;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class UserController {
    private final UserService users;
    private final FileApi files;

    public UserController(UserService users, FileApi files) {
        this.users = users;
        this.files = files;
    }

    public record ProfileReq(@Size(max = 32) String nickname, @Pattern(regexp = "\\d{1,19}") String avatarFileId) {}

    @GetMapping("/user/profile")
    public ApiResult<Map<String, Object>> profile() {
        UserApi.UserInfo u = users.get(CurrentUser.userId());
        return ApiResult.ok(Map.of("nickname", u.nickname() == null ? "" : u.nickname(),
                "avatarUrl", u.avatarFileId() == null ? "" : files.url(u.avatarFileId())));
    }

    @PutMapping("/user/profile")
    public ApiResult<Void> update(@RequestBody @jakarta.validation.Valid ProfileReq req) {
        users.updateProfile(CurrentUser.userId(), req.nickname(), req.avatarFileId());
        return ApiResult.ok();
    }

    /** 申请注销：进入冷静期，期满删除全部云端数据；冷静期内登录即撤销 */
    @PostMapping("/account/deletion")
    public ApiResult<Map<String, LocalDateTime>> delete() {
        return ApiResult.ok(Map.of("scheduledAt", users.requestDeletion(CurrentUser.userId())));
    }
}
