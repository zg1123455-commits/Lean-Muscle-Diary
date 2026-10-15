package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.BodyDayDTO;
import com.leanmuscle.fitness.service.BodyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 小程序：身体数据（每天一条，整天覆盖写入） */
@RestController
@RequestMapping("/api/body")
@RequiredArgsConstructor
public class AppBodyController {
    private final BodyService bodyService;

    @GetMapping
    public Result<List<BodyDayDTO>> list(@RequestParam(defaultValue = "120") int days) {
        return Result.ok(bodyService.list(UserContext.userId(), days));
    }

    @PutMapping
    public Result<Void> save(@RequestBody @Valid BodyDayDTO dto) {
        bodyService.save(UserContext.userId(), dto);
        return Result.ok();
    }
}
