package com.leanmuscle.fitness.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.leanmuscle.fitness.entity.AdminUser;
import org.apache.ibatis.annotations.Mapper;

/** AdminUser 表的数据访问（通用增删改查由 MyBatis-Plus BaseMapper 提供） */
@Mapper
public interface AdminUserMapper extends BaseMapper<AdminUser> {}
