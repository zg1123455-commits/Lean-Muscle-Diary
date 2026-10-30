package com.leanmuscle.fitness.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.leanmuscle.fitness.entity.CatalogItem;
import org.apache.ibatis.annotations.Mapper;

/** CatalogItem 表的数据访问（通用增删改查由 MyBatis-Plus BaseMapper 提供） */
@Mapper
public interface CatalogItemMapper extends BaseMapper<CatalogItem> {}
