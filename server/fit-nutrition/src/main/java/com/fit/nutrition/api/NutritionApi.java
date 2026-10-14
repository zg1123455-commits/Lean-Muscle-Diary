package com.fit.nutrition.api;

import java.util.List;

/** 饮食模块对外接口（管理后台看用户概况用） */
public interface NutritionApi {
    Summary summary(long userId);

    record Summary(long meals30d, int days30d, int avgProtein30d, List<String> recent) {}
}
