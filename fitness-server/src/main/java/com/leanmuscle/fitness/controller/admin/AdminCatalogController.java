package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.CatalogItemDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.CatalogService;
import com.leanmuscle.fitness.vo.admin.CatalogItemVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** 后台：动作库、食物库 */
@RestController
@RequestMapping("/admin/api/catalog/{kind}")
@RequiredArgsConstructor
public class AdminCatalogController {
    private final CatalogService catalogService;

    @RequirePermission("catalog:write")
    @GetMapping
    public Result<PageResult<CatalogItemVO>> page(@PathVariable String kind, @RequestParam(required = false) String q, @RequestParam(required = false) String category,
                                                  @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "50") int size) {
        return Result.ok(catalogService.page(kind, q, category, page, size));
    }

    @RequirePermission("catalog:write")
    @OperationLog("保存资料库条目")
    @PostMapping
    public Result<CatalogItemVO> save(@PathVariable String kind, @RequestBody CatalogItemDTO dto) {
        return Result.ok(catalogService.save(kind, dto, UserContext.adminId()));
    }

    @RequirePermission("catalog:write")
    @OperationLog("批量导入资料库")
    @PostMapping("/import")
    public Result<Map<String, Integer>> importAll(@PathVariable String kind, @RequestBody List<CatalogItemDTO> list) {
        int[] r = catalogService.importAll(kind, list, UserContext.adminId());
        return Result.ok(Map.of("added", r[0], "updated", r[1]));
    }

    @RequirePermission("catalog:write")
    @OperationLog("删除资料库条目")
    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable String kind, @PathVariable long id) {
        catalogService.delete(kind, id);
        return Result.ok();
    }
}
