package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.SnapshotPushDTO;
import com.leanmuscle.fitness.service.SnapshotService;
import com.leanmuscle.fitness.vo.app.SnapshotVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：整份数据备份 / 恢复 */
@RestController
@RequestMapping("/api/sync/snapshot")
@RequiredArgsConstructor
public class AppSnapshotController {
    private final SnapshotService snapshotService;

    @PutMapping
    public Result<Void> push(@RequestBody @Valid SnapshotPushDTO dto) {
        snapshotService.push(UserContext.userId(), dto.getVersion(), dto.getData());
        return Result.ok();
    }

    @GetMapping
    public Result<SnapshotVO> pull() {
        return Result.ok(snapshotService.pull(UserContext.userId()));
    }
}
