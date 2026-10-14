package com.fit.sync.web;

import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.sync.internal.SyncService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sync/snapshot")
public class SyncController {
    private final SyncService sync;

    public SyncController(SyncService sync) {
        this.sync = sync;
    }

    public record PushReq(@Min(1) @Max(1000) int version, @NotBlank String data) {}

    @PutMapping
    public ApiResult<Void> push(@RequestBody @Valid PushReq req) {
        sync.push(CurrentUser.userId(), req.version(), req.data());
        return ApiResult.ok();
    }

    @GetMapping
    public ApiResult<SyncService.Snapshot> pull() {
        return ApiResult.ok(sync.pull(CurrentUser.userId()));
    }
}
