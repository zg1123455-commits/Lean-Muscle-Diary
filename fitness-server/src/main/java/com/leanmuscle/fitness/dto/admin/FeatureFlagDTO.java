package com.leanmuscle.fitness.dto.admin;

import com.fasterxml.jackson.databind.annotation.JsonSerialize;
import com.fasterxml.jackson.databind.ser.std.ToStringSerializer;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 功能开关（保存和查询共用） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FeatureFlagDTO {
    /** 开关编码 */
    private String code;
    /** 名称 */
    private String name;
    /** 是否开启 */
    private boolean enabled;
    /** 灰度比例 0–100 */
    private int rolloutPercent;
    /** 白名单用户 ID */
    @JsonSerialize(contentUsing = ToStringSerializer.class)
    private List<Long> whitelist;
    /** 说明 */
    private String remark;
}
