package com.leanmuscle.fitness.common.result;

import com.baomidou.mybatisplus.core.metadata.IPage;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** 分页结果：总条数 + 当前页数据 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PageResult<T> {
    private long total;
    private List<T> list;

    public static <T> PageResult<T> of(IPage<?> page, List<T> list) {
        return new PageResult<>(page.getTotal(), list);
    }
}
