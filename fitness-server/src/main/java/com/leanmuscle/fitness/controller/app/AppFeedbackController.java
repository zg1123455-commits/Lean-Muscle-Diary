package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.FeedbackDTO;
import com.leanmuscle.fitness.service.FeedbackService;
import com.leanmuscle.fitness.vo.app.IdVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：意见反馈 */
@RestController
@RequestMapping("/api/feedback")
@RequiredArgsConstructor
public class AppFeedbackController {
    private final FeedbackService feedbackService;

    @PostMapping
    public Result<IdVO> submit(@RequestBody @Valid FeedbackDTO dto) {
        return Result.ok(new IdVO(feedbackService.submit(UserContext.userId(), dto)));
    }
}
