package com.fit.notice.web;

import com.fit.common.web.ApiResult;
import com.fit.notice.api.NoticeApi;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/notices")
public class NoticeController {
    private final NoticeApi notices;

    public NoticeController(NoticeApi notices) {
        this.notices = notices;
    }

    @GetMapping
    public ApiResult<List<NoticeApi.Notice>> active() {
        return ApiResult.ok(notices.active());
    }
}
