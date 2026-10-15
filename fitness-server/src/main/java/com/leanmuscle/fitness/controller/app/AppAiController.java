package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.AiCompleteDTO;
import com.leanmuscle.fitness.service.AiChatService;
import com.leanmuscle.fitness.vo.app.AiReplyVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 小程序：AI 对话 / 识别 */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AppAiController {
    private final AiChatService aiChatService;

    @PostMapping("/complete")
    public Result<AiReplyVO> complete(@RequestBody @Valid AiCompleteDTO dto) {
        return Result.ok(aiChatService.complete(UserContext.userId(), dto));
    }
}
