package com.fit.ai.internal;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

public final class Mappers {
    private Mappers() {}

    @Mapper
    public interface ProviderMapper extends BaseMapper<Entities.AiProvider> {}

    @Mapper
    public interface SceneMapper extends BaseMapper<Entities.AiScene> {}

    @Mapper
    public interface PromptMapper extends BaseMapper<Entities.PromptTemplate> {}

    @Mapper
    public interface CallLogMapper extends BaseMapper<Entities.AiCallLog> {}
}
