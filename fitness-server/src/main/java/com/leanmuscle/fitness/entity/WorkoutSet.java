package com.leanmuscle.fitness.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

/** 训练中的一组（set_no=0 表示动作在训练里但没做组）（表 workout_set） */
@Data
@TableName("workout_set")
public class WorkoutSet {
    /** 主键 */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;
    /** 所属训练 */
    private Long workoutId;
    /** 用户 ID */
    private Long userId;
    /** 动作名 */
    private String exercise;
    /** 动作顺序 */
    private Integer exSeq;
    /** 目标次数下限 */
    private Integer lo;
    /** 目标次数上限 */
    private Integer hi;
    /** 是否大重量复合动作 */
    private Boolean big;
    /** 第几组 */
    private Integer setNo;
    /** 重量 kg */
    private Double weight;
    /** 次数 */
    private Integer reps;
    /** 感受：轻松 / 刚好 / 力竭 */
    private String feel;
}
