package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.service.NoticeService;
import com.leanmuscle.fitness.vo.app.NoticeVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 小程序：当前有效的公告 */
@RestController
@RequestMapping("/api/notices")
@RequiredArgsConstructor
public class AppNoticeController {
    private final NoticeService noticeService;

    @GetMapping
    public Result<List<NoticeVO>> listActive() {
        return Result.ok(noticeService.listActive());
    }
}
