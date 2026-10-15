package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.FileService;
import com.leanmuscle.fitness.vo.admin.FileVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 后台：用户上传的文件 */
@RestController
@RequestMapping("/admin/api/files")
@RequiredArgsConstructor
public class AdminFileController {
    private final FileService fileService;

    @RequirePermission("file:read")
    @GetMapping
    public Result<PageResult<FileVO>> page(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                           @RequestParam(required = false) String purpose, @RequestParam(required = false) Long userId) {
        return Result.ok(fileService.page(page, size, purpose, userId));
    }

    /** 查看文件本身属于敏感操作，也记审计 */
    @RequirePermission("file:read")
    @OperationLog("查看用户文件")
    @GetMapping("/{id}/url")
    public Result<String> url(@PathVariable String id) {
        return Result.ok(fileService.getUrl(id));
    }

    @RequirePermission("file:write")
    @OperationLog("删除文件")
    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable String id) {
        fileService.delete(id);
        return Result.ok();
    }
}
