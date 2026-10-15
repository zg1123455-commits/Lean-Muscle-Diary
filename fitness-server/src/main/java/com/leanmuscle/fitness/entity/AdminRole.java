package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 后台角色（表 admin_role） */
@Data
@TableName("admin_role")
public class AdminRole {
    /** 角色编码（主键） */
    @TableId(type = IdType.INPUT)
    private String code;
    /** 名称 */
    private String name;
    /** 权限点（JSON 数组） */
    private String permissions;
    /** 修改时间 */
    private LocalDateTime updatedAt;
}
