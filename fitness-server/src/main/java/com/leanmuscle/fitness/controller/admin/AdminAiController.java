package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.AiProviderDTO;
import com.leanmuscle.fitness.dto.admin.AiSceneDTO;
import com.leanmuscle.fitness.dto.admin.PromptCreateDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.AiConfigService;
import com.leanmuscle.fitness.vo.admin.AiCallLogVO;
import com.leanmuscle.fitness.vo.admin.AiProviderVO;
import com.leanmuscle.fitness.vo.admin.PromptVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 后台：AI 服务商、场景路由、提示词版本、调用日志 */
@RestController
@RequestMapping("/admin/api/ai")
@RequiredArgsConstructor
public class AdminAiController {
    private final AiConfigService aiConfigService;

    @RequirePermission("ai:read")
    @GetMapping("/providers")
    public Result<List<AiProviderVO>> listProviders() {
        return Result.ok(aiConfigService.listProviders());
    }

    @RequirePermission("ai:write")
    @OperationLog("保存 AI 服务商")
    @PostMapping("/providers")
    public Result<AiProviderVO> saveProvider(@RequestBody AiProviderDTO dto) {
        return Result.ok(aiConfigService.saveProvider(dto));
    }

    @RequirePermission("ai:write")
    @OperationLog("测试 AI 服务商")
    @PostMapping("/providers/{id}/test")
    public Result<String> testProvider(@PathVariable long id) {
        return Result.ok(aiConfigService.testProvider(id));
    }

    @RequirePermission("ai:read")
    @GetMapping("/scenes")
    public Result<List<AiSceneDTO>> listScenes() {
        return Result.ok(aiConfigService.listScenes());
    }

    @RequirePermission("ai:write")
    @OperationLog("修改 AI 场景路由")
    @PutMapping("/scenes")
    public Result<Void> saveScene(@RequestBody AiSceneDTO dto) {
        aiConfigService.saveScene(dto);
        return Result.ok();
    }

    @RequirePermission("ai:read")
    @GetMapping("/prompts")
    public Result<List<PromptVO>> listPrompts(@RequestParam String scene) {
        return Result.ok(aiConfigService.listPrompts(scene));
    }

    @RequirePermission("ai:write")
    @OperationLog("新建提示词版本")
    @PostMapping("/prompts")
    public Result<PromptVO> createPrompt(@RequestBody @Valid PromptCreateDTO dto) {
        return Result.ok(aiConfigService.createPrompt(dto.getScene(), dto.getSystemPrompt(), UserContext.adminId()));
    }

    @RequirePermission("ai:write")
    @OperationLog("发布 / 回滚提示词")
    @PostMapping("/prompts/{id}/publish")
    public Result<Void> publishPrompt(@PathVariable long id) {
        aiConfigService.publishPrompt(id);
        return Result.ok();
    }

    @RequirePermission("ai:read")
    @GetMapping("/logs")
    public Result<PageResult<AiCallLogVO>> pageLogs(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                    @RequestParam(required = false) String scene, @RequestParam(required = false) Long userId,
                                                    @RequestParam(required = false) Boolean success) {
        return Result.ok(aiConfigService.pageLogs(page, size, scene, userId, success));
    }
}
