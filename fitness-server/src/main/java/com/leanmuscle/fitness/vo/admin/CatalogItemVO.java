package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 资料库条目（后台） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CatalogItemVO {
    /** ID */
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    /** 编码 */
    private String code;
    /** 名称 */
    private String name;
    /** 分类 */
    private String category;
    /** 其余字段 */
    private JsonNode data;
    /** 是否上架 */
    private boolean enabled;
    /** 排序 */
    private int sort;
    /** 修改时间 */
    private LocalDateTime updatedAt;
}
