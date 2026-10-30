package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.app.DiaryDTO;
import com.leanmuscle.fitness.service.DiaryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 小程序：手记 */
@RestController
@RequestMapping("/api/diary")
@RequiredArgsConstructor
public class AppDiaryController {
    private final DiaryService diaryService;

    @GetMapping
    public Result<List<DiaryDTO>> list(@RequestParam(defaultValue = "400") int days) {
        return Result.ok(diaryService.list(UserContext.userId(), days));
    }

    @PostMapping
    public Result<Void> save(@RequestBody @Valid DiaryDTO dto) {
        diaryService.save(UserContext.userId(), dto);
        return Result.ok();
    }

    @DeleteMapping("/{clientId}")
    public Result<Void> delete(@PathVariable String clientId) {
        diaryService.delete(UserContext.userId(), clientId);
        return Result.ok();
    }
}
