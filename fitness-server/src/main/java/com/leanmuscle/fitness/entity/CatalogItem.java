package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/** 资料库条目（表 catalog_item）：动作库、食物库共用，kind 区分；各自的字段放在 data（JSON） */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("catalog_item")
public class CatalogItem extends BaseEntity {
    /** 种类：exercise / food */
    private String kind;
    /** 编码（同一种类内唯一，批量导入按它覆盖） */
    private String code;
    /** 名称 */
    private String name;
    /** 分类：动作是部位（胸 / 背…），食物是食物类别（主食 / 肉类…） */
    private String category;
    /** 其余字段（JSON 对象，结构见 CatalogKind） */
    private String data;
    /** 是否上架 */
    private Boolean enabled;
    /** 排序（小的在前） */
    private Integer sort;
    /** 修改人 */
    private Long updatedBy;
}
