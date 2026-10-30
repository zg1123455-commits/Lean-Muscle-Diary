package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.leanmuscle.fitness.common.util.DateUtils;
import com.leanmuscle.fitness.dto.app.DiaryDTO;
import com.leanmuscle.fitness.entity.Diary;
import com.leanmuscle.fitness.mapper.DiaryMapper;
import com.leanmuscle.fitness.service.DiaryService;
import com.leanmuscle.fitness.service.LimitService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DiaryServiceImpl implements DiaryService {
    private final DiaryMapper diaryMapper;
    private final LimitService limitService;

    @Override
    public void save(long userId, DiaryDTO dto) {
        DateUtils.requireRecent(dto.getDate());
        limitService.checkText("text.diary", dto.getText());
        Diary exist = diaryMapper.selectOne(new LambdaQueryWrapper<Diary>().eq(Diary::getUserId, userId).eq(Diary::getClientId, dto.getClientId()));
        String tags = dto.getTags() == null || dto.getTags().isEmpty() ? null : String.join(",", dto.getTags());
        if (exist != null) { // 改正文、补 AI 整理结果；清空的字段也要写回空
            diaryMapper.update(null, new LambdaUpdateWrapper<Diary>().eq(Diary::getId, exist.getId())
                    .set(Diary::getText, dto.getText().strip()).set(Diary::getMood, dto.getMood()).set(Diary::getTags, tags)
                    .set(Diary::getSummary, blankToNull(dto.getSummary())).set(Diary::getAdvice, blankToNull(dto.getAdvice())));
            return;
        }
        Diary d = new Diary();
        d.setUserId(userId);
        d.setClientId(dto.getClientId());
        d.setEntryDate(dto.getDate());
        d.setText(dto.getText().strip());
        d.setMood(dto.getMood());
        d.setTags(tags);
        d.setSummary(blankToNull(dto.getSummary()));
        d.setAdvice(blankToNull(dto.getAdvice()));
        try {
            diaryMapper.insert(d);
        } catch (DuplicateKeyException e) { /* 同一条并发提交，已经存了 */ }
    }

    @Override
    public void delete(long userId, String clientId) {
        diaryMapper.delete(new LambdaQueryWrapper<Diary>().eq(Diary::getUserId, userId).eq(Diary::getClientId, clientId)); // 不存在视为已删除
    }

    @Override
    public List<DiaryDTO> list(long userId, int days) {
        return diaryMapper.selectList(new LambdaQueryWrapper<Diary>().eq(Diary::getUserId, userId).ge(Diary::getEntryDate, DateUtils.startOfLastDays(days))
                        .orderByDesc(Diary::getEntryDate).orderByDesc(Diary::getId).last("limit 1000"))
                .stream().map(d -> new DiaryDTO(d.getClientId(), d.getEntryDate(), d.getText(), d.getMood(),
                        d.getTags() == null ? List.of() : Arrays.asList(d.getTags().split(",")), d.getSummary(), d.getAdvice())).toList();
    }

    @Override
    public void deleteByUser(long userId) {
        diaryMapper.delete(new LambdaQueryWrapper<Diary>().eq(Diary::getUserId, userId));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
