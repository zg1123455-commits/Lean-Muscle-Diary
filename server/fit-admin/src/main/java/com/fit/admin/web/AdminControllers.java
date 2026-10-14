package com.fit.admin.web;

import com.fit.admin.internal.AdminUserService;
import com.fit.admin.internal.Entities;
import com.fit.admin.security.Audit;
import com.fit.admin.security.Perm;
import com.fit.admin.security.RequirePerm;
import com.fit.ai.api.AiAdminApi;
import com.fit.common.data.PageResult;
import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.config.api.ConfigApi;
import com.fit.config.api.FeatureApi;
import com.fit.file.api.FileApi;
import com.fit.notice.api.NoticeApi;
import com.fit.privacy.api.PrivacyApi;
import com.fit.user.api.UserApi;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 管理后台接口。每个接口都标注所需权限点；写操作标注审计。
 * 只调用各模块的 api 接口，不直接碰别的模块的表。
 */
public final class AdminControllers {
    private AdminControllers() {}

    static long me() {
        return CurrentUser.adminIdOrNull();
    }

    @RestController
    @RequestMapping("/admin/api/dashboard")
    public static class Dashboard {
        private final UserApi users;
        private final AiAdminApi ai;

        public Dashboard(UserApi users, AiAdminApi ai) {
            this.users = users;
            this.ai = ai;
        }

        @RequirePerm("dashboard:read")
        @GetMapping
        public ApiResult<Map<String, Object>> get() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("usersTotal", users.count(null));
            m.put("usersBanned", users.count(UserApi.BANNED));
            m.put("usersDeleting", users.count(UserApi.DELETING));
            m.put("dau", users.countLoginSince(LocalDate.now().atStartOfDay()));
            m.put("wau", users.countLoginSince(LocalDate.now().minusDays(6).atStartOfDay()));
            m.put("ai", ai.todayStats());
            return ApiResult.ok(m);
        }
    }

    @RestController
    @RequestMapping("/admin/api/users")
    public static class Users {
        private final UserApi users;
        private final com.fit.training.api.TrainingApi training;
        private final com.fit.nutrition.api.NutritionApi nutrition;
        private final com.fit.body.api.BodyApi body;

        public Users(UserApi users, com.fit.training.api.TrainingApi training, com.fit.nutrition.api.NutritionApi nutrition, com.fit.body.api.BodyApi body) {
            this.users = users;
            this.training = training;
            this.nutrition = nutrition;
            this.body = body;
        }

        /** 用户训练 / 饮食 / 身体概况：属于健康类个人信息，查看即记审计 */
        @RequirePerm("user:read")
        @Audit("查看用户健康数据概况")
        @GetMapping("/{id}/overview")
        public ApiResult<Map<String, Object>> overview(@PathVariable long id) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("training", training.summary(id));
            m.put("nutrition", nutrition.summary(id));
            m.put("body", body.summary(id));
            return ApiResult.ok(m);
        }

        @RequirePerm("user:read")
        @GetMapping
        public ApiResult<PageResult<UserApi.UserInfo>> page(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                            @RequestParam(required = false) String keyword, @RequestParam(required = false) Integer status) {
            PageResult<UserApi.UserInfo> p = users.page(page, size, keyword, status);
            // openid 只露出末 6 位
            return ApiResult.ok(new PageResult<>(p.total(), p.list().stream().map(u -> new UserApi.UserInfo(u.id(), "…" + tail(u.openid()), u.nickname(),
                    u.avatarFileId(), u.status(), u.createdAt(), u.lastLoginAt(), u.deletionRequestedAt())).toList()));
        }

        private static String tail(String s) {
            return s == null || s.length() < 6 ? "" : s.substring(s.length() - 6);
        }

        @RequirePerm("user:write")
        @Audit("封禁用户")
        @PostMapping("/{id}/ban")
        public ApiResult<Void> ban(@PathVariable long id) {
            users.setStatus(id, UserApi.BANNED, me());
            return ApiResult.ok();
        }

        @RequirePerm("user:write")
        @Audit("解封用户")
        @PostMapping("/{id}/unban")
        public ApiResult<Void> unban(@PathVariable long id) {
            users.setStatus(id, UserApi.NORMAL, me());
            return ApiResult.ok();
        }
    }

    @RestController
    @RequestMapping("/admin/api/privacy")
    public static class Privacy {
        private final PrivacyApi privacy;

        public Privacy(PrivacyApi privacy) {
            this.privacy = privacy;
        }

        @RequirePerm("privacy:read")
        @GetMapping("/policies")
        public ApiResult<List<PrivacyApi.Policy>> policies() {
            return ApiResult.ok(privacy.policies());
        }

        @RequirePerm("privacy:write")
        @Audit("发布新版隐私协议")
        @PostMapping("/policies")
        public ApiResult<Void> publish(@RequestBody PrivacyApi.Policy p) {
            privacy.publish(p, me());
            return ApiResult.ok();
        }

        @RequirePerm("privacy:read")
        @GetMapping("/consents")
        public ApiResult<PageResult<PrivacyApi.Consent>> consents(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                                  @RequestParam(required = false) Long userId) {
            return ApiResult.ok(privacy.consents(page, size, userId));
        }
    }

    @RestController
    @RequestMapping("/admin/api/ai")
    public static class Ai {
        private final AiAdminApi ai;

        public Ai(AiAdminApi ai) {
            this.ai = ai;
        }

        @RequirePerm("ai:read")
        @GetMapping("/providers")
        public ApiResult<List<AiAdminApi.Provider>> providers() {
            return ApiResult.ok(ai.providers());
        }

        @RequirePerm("ai:write")
        @Audit("保存 AI 服务商")
        @PostMapping("/providers")
        public ApiResult<AiAdminApi.Provider> save(@RequestBody AiAdminApi.ProviderReq r) {
            return ApiResult.ok(ai.saveProvider(r));
        }

        @RequirePerm("ai:write")
        @Audit("测试 AI 服务商")
        @PostMapping("/providers/{id}/test")
        public ApiResult<String> test(@PathVariable long id) {
            return ApiResult.ok(ai.testProvider(id));
        }

        @RequirePerm("ai:read")
        @GetMapping("/scenes")
        public ApiResult<List<AiAdminApi.Scene>> scenes() {
            return ApiResult.ok(ai.scenes());
        }

        @RequirePerm("ai:write")
        @Audit("修改 AI 场景路由")
        @PutMapping("/scenes")
        public ApiResult<Void> saveScene(@RequestBody AiAdminApi.Scene s) {
            ai.saveScene(s);
            return ApiResult.ok();
        }

        @RequirePerm("ai:read")
        @GetMapping("/prompts")
        public ApiResult<List<AiAdminApi.Prompt>> prompts(@RequestParam String scene) {
            return ApiResult.ok(ai.prompts(scene));
        }

        public record PromptReq(@NotBlank String scene, @NotBlank @Size(max = 8000) String systemPrompt) {}

        @RequirePerm("ai:write")
        @Audit("新建提示词版本")
        @PostMapping("/prompts")
        public ApiResult<AiAdminApi.Prompt> createPrompt(@RequestBody @Valid PromptReq r) {
            return ApiResult.ok(ai.createPrompt(r.scene(), r.systemPrompt(), me()));
        }

        @RequirePerm("ai:write")
        @Audit("发布 / 回滚提示词")
        @PostMapping("/prompts/{id}/publish")
        public ApiResult<Void> publish(@PathVariable long id) {
            ai.publishPrompt(id);
            return ApiResult.ok();
        }

        @RequirePerm("ai:read")
        @GetMapping("/logs")
        public ApiResult<PageResult<AiAdminApi.CallLog>> logs(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                              @RequestParam(required = false) String scene, @RequestParam(required = false) Long userId,
                                                              @RequestParam(required = false) Boolean success) {
            return ApiResult.ok(ai.logs(page, size, scene, userId, success));
        }
    }

    @RestController
    @RequestMapping("/admin/api/configs")
    public static class Configs {
        private final ConfigApi config;

        public Configs(ConfigApi config) {
            this.config = config;
        }

        @RequirePerm("config:read")
        @GetMapping
        public ApiResult<List<ConfigApi.ConfigItem>> list() {
            return ApiResult.ok(config.list());
        }

        public record SetReq(@NotBlank @Size(max = 100000) String value, @Size(max = 255) String remark) {}

        @RequirePerm("config:write")
        @Audit("修改系统参数")
        @PutMapping("/{key}")
        public ApiResult<Void> set(@PathVariable String key, @RequestBody @Valid SetReq r) {
            config.set(key, r.value(), r.remark(), me());
            return ApiResult.ok();
        }
    }

    @RestController
    @RequestMapping("/admin/api/flags")
    public static class Flags {
        private final FeatureApi flags;

        public Flags(FeatureApi flags) {
            this.flags = flags;
        }

        @RequirePerm("config:read")
        @GetMapping
        public ApiResult<List<FeatureApi.Flag>> list() {
            return ApiResult.ok(flags.list());
        }

        @RequirePerm("flag:write")
        @Audit("修改功能开关")
        @PutMapping
        public ApiResult<Void> save(@RequestBody FeatureApi.Flag f) {
            flags.save(f, me());
            return ApiResult.ok();
        }
    }

    @RestController
    @RequestMapping("/admin/api/notices")
    public static class Notices {
        private final NoticeApi notices;

        public Notices(NoticeApi notices) {
            this.notices = notices;
        }

        @RequirePerm("notice:write")
        @GetMapping
        public ApiResult<PageResult<NoticeApi.Notice>> page(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) {
            return ApiResult.ok(notices.page(page, size));
        }

        @RequirePerm("notice:write")
        @Audit("保存公告")
        @PostMapping
        public ApiResult<NoticeApi.Notice> save(@RequestBody NoticeApi.Notice n) {
            return ApiResult.ok(notices.save(n, me()));
        }

        @RequirePerm("notice:write")
        @Audit("删除公告")
        @DeleteMapping("/{id}")
        public ApiResult<Void> delete(@PathVariable long id) {
            notices.delete(id);
            return ApiResult.ok();
        }
    }

    @RestController
    @RequestMapping("/admin/api/files")
    public static class Files {
        private final FileApi files;

        public Files(FileApi files) {
            this.files = files;
        }

        @RequirePerm("file:read")
        @GetMapping
        public ApiResult<PageResult<FileApi.FileMeta>> page(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                            @RequestParam(required = false) String purpose, @RequestParam(required = false) Long userId) {
            return ApiResult.ok(files.page(page, size, purpose, userId));
        }

        /** 查看文件本身属于敏感操作，也记审计 */
        @RequirePerm("file:read")
        @Audit("查看用户文件")
        @GetMapping("/{id}/url")
        public ApiResult<String> url(@PathVariable String id) {
            return ApiResult.ok(files.url(id));
        }

        @RequirePerm("file:write")
        @Audit("删除文件")
        @DeleteMapping("/{id}")
        public ApiResult<Void> delete(@PathVariable String id) {
            files.delete(id);
            return ApiResult.ok();
        }
    }

    @RestController
    @RequestMapping("/admin/api/system")
    public static class SystemAdmin {
        private final AdminUserService admins;

        public SystemAdmin(AdminUserService admins) {
            this.admins = admins;
        }

        @RequirePerm("audit:read")
        @GetMapping("/audits")
        public ApiResult<PageResult<Entities.AuditLog>> audits(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                               @RequestParam(required = false) Long adminId, @RequestParam(required = false) String action) {
            return ApiResult.ok(admins.audits(page, size, adminId, action));
        }

        @RequirePerm("admin:write")
        @GetMapping("/admins")
        public ApiResult<List<AdminUserService.AdminView>> list() {
            return ApiResult.ok(admins.list());
        }

        @RequirePerm("admin:write")
        @Audit("新建后台账号")
        @PostMapping("/admins")
        public ApiResult<Void> create(@RequestBody AdminUserService.AdminReq r) {
            admins.create(r);
            return ApiResult.ok();
        }

        @RequirePerm("admin:write")
        @Audit("修改后台账号")
        @PutMapping("/admins/{id}")
        public ApiResult<Void> update(@PathVariable long id, @RequestBody AdminUserService.AdminReq r) {
            admins.update(id, r, me());
            return ApiResult.ok();
        }

        public record ResetReq(@NotBlank @Size(max = 128) String password) {}

        @RequirePerm("admin:write")
        @Audit("重置后台账号密码")
        @PostMapping("/admins/{id}/reset-password")
        public ApiResult<Void> reset(@PathVariable long id, @RequestBody @Valid ResetReq r) {
            admins.resetPassword(id, r.password());
            return ApiResult.ok();
        }

        @RequirePerm("admin:write")
        @GetMapping("/roles")
        public ApiResult<Map<String, Object>> roles() {
            return ApiResult.ok(Map.of("roles", admins.roles(), "perms", Perm.catalog()));
        }

        @RequirePerm("admin:write")
        @Audit("保存角色")
        @PutMapping("/roles")
        public ApiResult<Void> saveRole(@RequestBody AdminUserService.RoleView r) {
            admins.saveRole(r);
            return ApiResult.ok();
        }
    }
}
