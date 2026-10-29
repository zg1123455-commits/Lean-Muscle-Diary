package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.leanmuscle.fitness.common.util.DateUtils;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.dto.app.BodyDayDTO;
import com.leanmuscle.fitness.entity.BodyDaily;
import com.leanmuscle.fitness.mapper.BodyDailyMapper;
import com.leanmuscle.fitness.service.BodyService;
import com.leanmuscle.fitness.service.LimitService;
import com.leanmuscle.fitness.vo.admin.BodySummaryVO;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class BodyServiceImpl implements BodyService {
    private final BodyDailyMapper bodyDailyMapper;
    private final LimitService limitService;

    @Override
    public void save(long userId, BodyDayDTO d) {
        DateUtils.requireRecent(d.getDate());
        checkNumber("body.weight", d.getWeight());
        checkNumber("body.bf", d.getBf());
        checkNumber("body.steps", d.getSteps());
        checkNumber("body.sleep", d.getSleep());
        checkNumber("body.cardio", d.getCardio());
        checkNumber("body.waist", d.getWaist());
        checkNumber("body.chest", d.getChest());
        checkNumber("body.arm", d.getArm());
        checkNumber("body.neck", d.getNeck());
        checkNumber("body.hip", d.getHip());
        checkNumber("body.water", d.getWater());
        BodyDaily b = bodyDailyMapper.selectOne(new LambdaQueryWrapper<BodyDaily>().eq(BodyDaily::getUserId, userId).eq(BodyDaily::getDay, d.getDate()));
        boolean exists = b != null;
        if (!exists) {
            b = new BodyDaily();
            b.setUserId(userId);
            b.setDay(d.getDate());
        }
        b.setWeight(d.getWeight());
        b.setBf(d.getBf());
        b.setSteps(d.getSteps());
        b.setSleep(d.getSleep());
        b.setCardio(d.getCardio());
        b.setWaist(d.getWaist());
        b.setChest(d.getChest());
        b.setArm(d.getArm());
        b.setNeck(d.getNeck());
        b.setHip(d.getHip());
        b.setWater(d.getWater());
        b.setEnergy(d.getEnergy());
        b.setSupp(d.getSupp() == null ? null : JsonUtils.write(d.getSupp()));
        b.setPain(d.getPain() == null ? null : JsonUtils.write(d.getPain()));
        b.setPainLevel(d.getPainLevel());
        if (exists) {
            bodyDailyMapper.updateById(b);
            return;
        }
        try {
            bodyDailyMapper.insert(b);
        } catch (DuplicateKeyException e) { // 并发首写：改为更新
            save(userId, d);
        }
    }

    @Override
    public List<BodyDayDTO> list(long userId, int days) {
        return bodyDailyMapper.selectList(new LambdaQueryWrapper<BodyDaily>().eq(BodyDaily::getUserId, userId).ge(BodyDaily::getDay, DateUtils.startOfLastDays(days))
                .orderByAsc(BodyDaily::getDay)).stream().map(b -> new BodyDayDTO(
                b.getDay(), b.getWeight(), b.getBf(), b.getSteps(), b.getSleep(), b.getCardio(), b.getWaist(), b.getChest(), b.getArm(), b.getNeck(), b.getHip(),
                b.getWater(), b.getEnergy(),
                b.getSupp() == null ? null : JsonUtils.read(b.getSupp(), new TypeReference<Map<String, Boolean>>() {}),
                b.getPain() == null ? null : JsonUtils.read(b.getPain(), new TypeReference<List<String>>() {}), b.getPainLevel())).toList();
    }

    @Override
    public BodySummaryVO summary(long userId) {
        List<BodyDayDTO> l = list(userId, 30);
        List<BodyDayDTO> w = l.stream().filter(x -> x.getWeight() != null).toList();
        if (w.isEmpty()) return new BodySummaryVO(l.size(), null, null, null);
        BodyDayDTO first = w.get(0), last = w.get(w.size() - 1);
        return new BodySummaryVO(l.size(), last.getWeight(), last.getDate(), Math.round((last.getWeight() - first.getWeight()) * 10) / 10.0);
    }

    @Override
    public void deleteByUser(long userId) {
        bodyDailyMapper.delete(new LambdaQueryWrapper<BodyDaily>().eq(BodyDaily::getUserId, userId));
    }

    private void checkNumber(String key, Number v) {
        if (v != null) limitService.checkNumber(key, v.doubleValue());
    }
}
