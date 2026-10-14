package com.fit.common.data;

import java.util.List;

public record PageResult<T>(long total, List<T> list) {
    public static <T> PageResult<T> of(com.baomidou.mybatisplus.core.metadata.IPage<?> p, List<T> list) {
        return new PageResult<>(p.getTotal(), list);
    }
}
