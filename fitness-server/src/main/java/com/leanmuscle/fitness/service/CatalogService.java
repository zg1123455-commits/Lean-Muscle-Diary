package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.CatalogItemDTO;
import com.leanmuscle.fitness.vo.admin.CatalogItemVO;
import com.leanmuscle.fitness.vo.app.CatalogVO;

import java.util.List;

/** 资料库：动作库、食物库 */
public interface CatalogService {
    /** 小程序：上架的条目；版本号和 ver 一样时不下发列表 */
    CatalogVO list(String kind, String ver);

    /** 后台：按名称 / 编码搜索、按分类筛选 */
    PageResult<CatalogItemVO> page(String kind, String q, String category, int page, int size);

    CatalogItemVO save(String kind, CatalogItemDTO dto, long operatorId);

    /** 批量导入：按 code 新增或覆盖，全部校验通过才写入；返回 [新增数, 更新数] */
    int[] importAll(String kind, List<CatalogItemDTO> list, long operatorId);

    void delete(String kind, long id);
}
