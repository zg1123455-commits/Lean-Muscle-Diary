package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.WorkoutDTO;
import com.leanmuscle.fitness.service.WorkoutService;
import com.leanmuscle.fitness.vo.app.IdVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 小程序：训练记录 */
@RestController
@RequestMapping("/api/workouts")
@RequiredArgsConstructor
public class AppWorkoutController {
    private final WorkoutService workoutService;

    @GetMapping
    public Result<List<WorkoutDTO>> list(@RequestParam(defaultValue = "120") int days) {
        return Result.ok(workoutService.list(UserContext.userId(), days));
    }

    /** 新增或更新（按 clientId） */
    @PostMapping
    public Result<IdVO> save(@RequestBody @Valid WorkoutDTO dto) {
        return Result.ok(new IdVO(workoutService.save(UserContext.userId(), dto)));
    }

    @DeleteMapping("/{clientId}")
    public Result<Void> delete(@PathVariable String clientId) {
        workoutService.delete(UserContext.userId(), clientId);
        return Result.ok();
    }
}
