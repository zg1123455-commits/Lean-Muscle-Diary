package com.fit.nutrition.web;

import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.nutrition.api.MealDto;
import com.fit.nutrition.internal.NutritionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/meals")
public class MealController {
    private final NutritionService nutrition;

    public MealController(NutritionService nutrition) {
        this.nutrition = nutrition;
    }

    @GetMapping
    public ApiResult<List<MealDto>> list(@RequestParam(defaultValue = "35") int days) {
        return ApiResult.ok(nutrition.list(CurrentUser.userId(), days));
    }

    @PostMapping
    public ApiResult<Map<String, String>> save(@RequestBody @Valid MealDto d) {
        return ApiResult.ok(Map.of("id", nutrition.save(CurrentUser.userId(), d)));
    }

    @DeleteMapping("/{clientId}")
    public ApiResult<Void> delete(@PathVariable String clientId) {
        nutrition.delete(CurrentUser.userId(), clientId);
        return ApiResult.ok();
    }
}
