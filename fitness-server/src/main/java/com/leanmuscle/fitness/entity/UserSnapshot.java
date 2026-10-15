package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.time.LocalDateTime;
import lombok.Data;

/** 用户数据整体备份（加密）（表 user_snapshot） */
@Data
@TableName("user_snapshot")
public class UserSnapshot {
    /** 用户 ID（主键） */
    @TableId(type = IdType.INPUT)
    private Long userId;
    /** 数据格式版本 */
    private Integer version;
    /** 加密后的 JSON */
    private String dataEnc;
    /** 明文字节数 */
    private Integer size;
    /** 更新时间 */
    private LocalDateTime updatedAt;
}
