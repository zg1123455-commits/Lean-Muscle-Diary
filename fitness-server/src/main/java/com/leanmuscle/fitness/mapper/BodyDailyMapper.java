package com.leanmuscle.fitness.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.leanmuscle.fitness.entity.BodyDaily;
import org.apache.ibatis.annotations.Mapper;

/** BodyDaily 表的数据访问（通用增删改查由 MyBatis-Plus BaseMapper 提供） */
@Mapper
public interface BodyDailyMapper extends BaseMapper<BodyDaily> {}
