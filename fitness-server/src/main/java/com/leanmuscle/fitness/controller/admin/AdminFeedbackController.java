package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.FeedbackHandleDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.FeedbackService;
import com.leanmuscle.fitness.vo.admin.FeedbackVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 后台：意见反馈 */
@RestController
@RequestMapping("/admin/api/feedback")
@RequiredArgsConstructor
public class AdminFeedbackController {
    private final FeedbackService feedbackService;

    @RequirePermission("feedback:write")
    @GetMapping
    public Result<PageResult<FeedbackVO>> page(@RequestParam(required = false) Integer status,
                                               @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) {
        return Result.ok(feedbackService.page(status, page, size));
    }

    @RequirePermission("feedback:write")
    @OperationLog("处理意见反馈")
    @PostMapping("/{id}/handle")
    public Result<Void> handle(@PathVariable long id, @RequestBody @Valid FeedbackHandleDTO dto) {
        feedbackService.handle(id, dto, UserContext.adminId());
        return Result.ok();
    }
}
