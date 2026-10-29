package com.leanmuscle.fitness.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.leanmuscle.fitness.entity.Feedback;
import org.apache.ibatis.annotations.Mapper;

/** Feedback 表的数据访问（通用增删改查由 MyBatis-Plus BaseMapper 提供） */
@Mapper
public interface FeedbackMapper extends BaseMapper<Feedback> {}
