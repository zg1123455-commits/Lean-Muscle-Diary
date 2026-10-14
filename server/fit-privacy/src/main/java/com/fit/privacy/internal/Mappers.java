package com.fit.privacy.internal;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

public final class Mappers {
    private Mappers() {}

    @Mapper
    public interface PolicyMapper extends BaseMapper<PrivacyPolicy> {}

    @Mapper
    public interface ConsentMapper extends BaseMapper<PrivacyConsent> {}
}
