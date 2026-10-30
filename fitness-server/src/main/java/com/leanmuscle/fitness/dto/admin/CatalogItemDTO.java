package com.leanmuscle.fitness.dto.admin;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 新建 / 修改资料库条目（id 为空 = 新建；批量导入时按 code 覆盖） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CatalogItemDTO {
    /** ID */
    private Long id;
    /** 编码：小写字母、数字、短横线 */
    private String code;
    /** 名称 */
    private String name;
    /** 分类 */
    private String category;
    /** 其余字段，结构见 CatalogKind */
    private JsonNode data;
    /** 是否上架 */
    private boolean enabled = true;
    /** 排序 */
    private int sort;
}
