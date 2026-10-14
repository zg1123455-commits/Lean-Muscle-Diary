package com.fit.training.web;

import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.training.api.WorkoutDto;
import com.fit.training.internal.TrainingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/workouts")
public class WorkoutController {
    private final TrainingService training;

    public WorkoutController(TrainingService training) {
        this.training = training;
    }

    @GetMapping
    public ApiResult<List<WorkoutDto>> list(@RequestParam(defaultValue = "120") int days) {
        return ApiResult.ok(training.list(CurrentUser.userId(), days));
    }

    @PostMapping
    public ApiResult<Map<String, String>> save(@RequestBody @Valid WorkoutDto d) {
        return ApiResult.ok(Map.of("id", training.save(CurrentUser.userId(), d)));
    }

    @DeleteMapping("/{clientId}")
    public ApiResult<Void> delete(@PathVariable String clientId) {
        training.delete(CurrentUser.userId(), clientId);
        return ApiResult.ok();
    }
}
