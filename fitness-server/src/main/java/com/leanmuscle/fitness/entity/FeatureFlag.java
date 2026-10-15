package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 功能开关（表 feature_flag） */
@Data
@TableName("feature_flag")
public class FeatureFlag {
    /** 开关编码（主键） */
    @TableId(type = IdType.INPUT)
    private String code;
    /** 名称 */
    private String name;
    /** 是否开启 */
    private Boolean enabled;
    /** 灰度比例 0–100 */
    private Integer rolloutPercent;
    /** 白名单用户 ID（JSON 数组） */
    private String whitelist;
    /** 说明 */
    private String remark;
    /** 修改人 */
    private Long updatedBy;
    /** 修改时间 */
    private LocalDateTime updatedAt;
}
