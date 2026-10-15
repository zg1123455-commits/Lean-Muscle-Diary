package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.MealDTO;
import com.leanmuscle.fitness.service.MealService;
import com.leanmuscle.fitness.vo.app.IdVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 小程序：饮食记录 */
@RestController
@RequestMapping("/api/meals")
@RequiredArgsConstructor
public class AppMealController {
    private final MealService mealService;

    @GetMapping
    public Result<List<MealDTO>> list(@RequestParam(defaultValue = "35") int days) {
        return Result.ok(mealService.list(UserContext.userId(), days));
    }

    @PostMapping
    public Result<IdVO> save(@RequestBody @Valid MealDTO dto) {
        return Result.ok(new IdVO(mealService.save(UserContext.userId(), dto)));
    }

    @DeleteMapping("/{clientId}")
    public Result<Void> delete(@PathVariable String clientId) {
        mealService.delete(UserContext.userId(), clientId);
        return Result.ok();
    }
}
