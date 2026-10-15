package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.NoticeDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.NoticeService;
import com.leanmuscle.fitness.vo.app.NoticeVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 后台：公告 */
@RestController
@RequestMapping("/admin/api/notices")
@RequiredArgsConstructor
public class AdminNoticeController {
    private final NoticeService noticeService;

    @RequirePermission("notice:write")
    @GetMapping
    public Result<PageResult<NoticeVO>> page(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) {
        return Result.ok(noticeService.page(page, size));
    }

    @RequirePermission("notice:write")
    @OperationLog("保存公告")
    @PostMapping
    public Result<NoticeVO> save(@RequestBody NoticeDTO dto) {
        return Result.ok(noticeService.save(dto, UserContext.adminId()));
    }

    @RequirePermission("notice:write")
    @OperationLog("删除公告")
    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable long id) {
        noticeService.delete(id);
        return Result.ok();
    }
}
