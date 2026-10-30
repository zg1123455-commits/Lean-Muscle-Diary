package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.service.CatalogService;
import com.leanmuscle.fitness.vo.app.CatalogVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 小程序：动作库（exercise）、食物库（food） */
@RestController
@RequestMapping("/api/catalog")
@RequiredArgsConstructor
public class AppCatalogController {
    private final CatalogService catalogService;

    @GetMapping("/{kind}")
    public Result<CatalogVO> list(@PathVariable String kind, @RequestParam(required = false) String ver) {
        return Result.ok(catalogService.list(kind, ver));
    }
}
