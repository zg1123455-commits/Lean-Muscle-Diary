package com.fit.body.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fit.body.api.BodyApi;
import com.fit.body.api.BodyDayDto;
import com.fit.common.event.UserDeletedEvent;
import com.fit.common.limits.Limits;
import com.fit.common.util.Dates;
import com.fit.common.util.Json;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class BodyService implements BodyApi {
    private final BodyDailyMapper mapper;
    private final Limits limits;

    public BodyService(BodyDailyMapper mapper, Limits limits) {
        this.mapper = mapper;
        this.limits = limits;
    }

    /** 某天整份覆盖写入；每个数值按后台配置的边界值校验 */
    public void put(long userId, BodyDayDto d) {
        Dates.check(d.date());
        num("body.weight", d.weight());
        num("body.bf", d.bf());
        num("body.steps", d.steps());
        num("body.sleep", d.sleep());
        num("body.cardio", d.cardio());
        num("body.waist", d.waist());
        num("body.chest", d.chest());
        num("body.arm", d.arm());
        num("body.neck", d.neck());
        num("body.hip", d.hip());
        num("body.water", d.water());
        BodyDaily b = mapper.selectOne(new QueryWrapper<BodyDaily>().eq("user_id", userId).eq("day", d.date()));
        boolean exists = b != null;
        if (!exists) { b = new BodyDaily(); b.userId = userId; b.day = d.date(); }
        b.weight = d.weight(); b.bf = d.bf(); b.steps = d.steps(); b.sleep = d.sleep(); b.cardio = d.cardio();
        b.waist = d.waist(); b.chest = d.chest(); b.arm = d.arm(); b.neck = d.neck(); b.hip = d.hip();
        b.water = d.water(); b.energy = d.energy();
        b.supp = d.supp() == null ? null : Json.write(d.supp());
        b.pain = d.pain() == null ? null : Json.write(d.pain());
        b.painLevel = d.painLevel();
        if (exists) { mapper.updateById(b); return; }
        try {
            mapper.insert(b);
        } catch (DuplicateKeyException e) { // 并发首写
            put(userId, d);
        }
    }

    public List<BodyDayDto> list(long userId, int days) {
        return mapper.selectList(new QueryWrapper<BodyDaily>().eq("user_id", userId).ge("day", Dates.since(days)).orderByAsc("day")).stream().map(b -> new BodyDayDto(
                b.day, b.weight, b.bf, b.steps, b.sleep, b.cardio, b.waist, b.chest, b.arm, b.neck, b.hip, b.water, b.energy,
                b.supp == null ? null : Json.read(b.supp, new TypeReference<Map<String, Boolean>>() {}),
                b.pain == null ? null : Json.read(b.pain, new TypeReference<List<String>>() {}), b.painLevel)).toList();
    }

    private void num(String key, Number v) {
        if (v != null) limits.checkNumber(key, v.doubleValue());
    }

    @Override
    public Summary summary(long userId) {
        List<BodyDayDto> l = list(userId, 30);
        List<BodyDayDto> w = l.stream().filter(x -> x.weight() != null).toList();
        if (w.isEmpty()) return new Summary(l.size(), null, null, null);
        BodyDayDto first = w.get(0), last = w.get(w.size() - 1);
        return new Summary(l.size(), last.weight(), last.date(), Math.round((last.weight() - first.weight()) * 10) / 10.0);
    }

    @EventListener
    public void onUserDeleted(UserDeletedEvent e) {
        mapper.delete(new QueryWrapper<BodyDaily>().eq("user_id", e.userId()));
    }
}
