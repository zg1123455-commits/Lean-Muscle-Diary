package com.fit.nutrition.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fit.common.event.UserDeletedEvent;
import com.fit.common.limits.Limits;
import com.fit.common.util.Dates;
import com.fit.nutrition.api.MealDto;
import com.fit.nutrition.api.NutritionApi;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;

@Service
public class NutritionService implements NutritionApi {
    private final MealMapper meals;
    private final Limits limits;

    public NutritionService(MealMapper meals, Limits limits) {
        this.meals = meals;
        this.limits = limits;
    }

    /** clientId 幂等 */
    public String save(long userId, MealDto d) {
        Dates.check(d.date());
        limits.checkText("text.meal", d.text());
        Meal exist = meals.selectOne(new QueryWrapper<Meal>().eq("user_id", userId).eq("client_id", d.clientId()));
        if (exist != null) {
            // 同一条记录的估算结果后到（先存「估算中」，AI 返回后再更新）
            exist.protein = d.protein();
            exist.kcal = d.kcal();
            exist.source = d.source();
            meals.updateById(exist);
            return String.valueOf(exist.getId());
        }
        Meal m = new Meal();
        m.userId = userId;
        m.clientId = d.clientId();
        m.mealDate = d.date();
        m.slot = d.slot();
        m.text = d.text().strip();
        m.protein = d.protein();
        m.kcal = d.kcal();
        m.source = d.source();
        try {
            meals.insert(m);
        } catch (DuplicateKeyException e) {
            return String.valueOf(meals.selectOne(new QueryWrapper<Meal>().eq("user_id", userId).eq("client_id", d.clientId())).getId());
        }
        return String.valueOf(m.getId());
    }

    /** 按客户端 ID 删除（离线时客户端还不知道服务端 ID） */
    public void delete(long userId, String clientId) {
        meals.delete(new QueryWrapper<Meal>().eq("user_id", userId).eq("client_id", clientId)); // 不存在视为已删除（离线删除重放）
    }

    public List<MealDto> list(long userId, int days) {
        return meals.selectList(new QueryWrapper<Meal>().eq("user_id", userId).ge("meal_date", Dates.since(days)).orderByAsc("meal_date").orderByAsc("id").last("limit 2000"))
                .stream().map(m -> new MealDto(String.valueOf(m.getId()), m.clientId, m.mealDate, m.slot, m.text, m.protein, m.kcal, m.source)).toList();
    }

    @Override
    public Summary summary(long userId) {
        List<MealDto> l = list(userId, 30);
        int days = new HashSet<>(l.stream().map(MealDto::date).toList()).size();
        int avg = days == 0 ? 0 : (int) Math.round(l.stream().mapToInt(MealDto::protein).sum() / (double) days);
        return new Summary(l.size(), days, avg, l.stream().skip(Math.max(0, l.size() - 5)).map(m -> m.date() + " " + m.slot() + " · " + m.text() + " · " + m.protein() + " g").toList());
    }

    @EventListener
    public void onUserDeleted(UserDeletedEvent e) {
        meals.delete(new QueryWrapper<Meal>().eq("user_id", e.userId()));
    }
}
