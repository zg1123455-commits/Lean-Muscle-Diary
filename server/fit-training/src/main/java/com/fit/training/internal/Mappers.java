package com.fit.training.internal;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

public final class Mappers {
    private Mappers() {}

    @Mapper
    public interface WorkoutMapper extends BaseMapper<Entities.Workout> {}

    @Mapper
    public interface SetMapper extends BaseMapper<Entities.WorkoutSet> {}
}
