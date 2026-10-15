package com.leanmuscle.fitness.vo.admin;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 系统参数 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ConfigItemVO {
    /** 参数名 */
    private String key;
    /** 值（JSON） */
    private String value;
    /** 说明 */
    private String remark;
    /** 修改时间 */
    private String updatedAt;
}
