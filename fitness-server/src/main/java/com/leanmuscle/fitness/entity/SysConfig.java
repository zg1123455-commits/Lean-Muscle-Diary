package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 系统参数（值为 JSON）（表 sys_config） */
@Data
@TableName("sys_config")
public class SysConfig {
    /** 参数名（主键） */
    @TableId(value = "cfg_key", type = IdType.INPUT)
    private String cfgKey;
    /** 参数值 JSON */
    private String cfgValue;
    /** 说明 */
    private String remark;
    /** 修改人 */
    private Long updatedBy;
    /** 修改时间 */
    private LocalDateTime updatedAt;
}
