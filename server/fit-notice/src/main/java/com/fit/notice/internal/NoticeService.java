package com.fit.notice.internal;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fit.common.data.PageResult;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.notice.api.NoticeApi;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class NoticeService implements NoticeApi {
    private final NoticeMapper mapper;

    public NoticeService(NoticeMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public List<Notice> active() {
        LocalDateTime now = LocalDateTime.now();
        return mapper.selectList(new LambdaQueryWrapper<NoticeEntity>().eq(NoticeEntity::getEnabled, true).le(NoticeEntity::getStartAt, now)
                .and(w -> w.isNull(NoticeEntity::getEndAt).or().gt(NoticeEntity::getEndAt, now))
                .orderByDesc(NoticeEntity::getPinned).orderByDesc(NoticeEntity::getStartAt).last("limit 20")).stream().map(NoticeService::to).toList();
    }

    @Override
    public PageResult<Notice> page(int page, int size) {
        Page<NoticeEntity> p = mapper.selectPage(Page.of(page, Math.min(size, 100)), new LambdaQueryWrapper<NoticeEntity>().orderByDesc(NoticeEntity::getId));
        return PageResult.of(p, p.getRecords().stream().map(NoticeService::to).toList());
    }

    @Override
    public Notice save(Notice n, long operatorId) {
        if (n.title() == null || n.title().isBlank() || n.title().length() > 64) throw new BizException(ErrorCode.BAD_REQUEST, "标题 1–64 字");
        if (n.content() == null || n.content().length() > 5000) throw new BizException(ErrorCode.BAD_REQUEST, "内容最多 5000 字");
        if (n.endAt() != null && n.startAt() != null && !n.endAt().isAfter(n.startAt())) throw new BizException(ErrorCode.BAD_REQUEST, "结束时间要晚于开始时间");
        NoticeEntity e = n.id() == null ? new NoticeEntity() : mapper.selectById(n.id());
        if (e == null) throw BizException.of(ErrorCode.NOT_FOUND);
        e.setTitle(n.title().strip());
        e.setContent(n.content());
        e.setPinned(n.pinned());
        e.setStartAt(n.startAt() == null ? LocalDateTime.now() : n.startAt());
        e.setEndAt(n.endAt());
        e.setEnabled(n.enabled());
        e.setUpdatedBy(operatorId);
        if (n.id() == null) mapper.insert(e); else mapper.updateById(e);
        return to(e);
    }

    @Override
    public void delete(long id) {
        mapper.deleteById(id);
    }

    private static Notice to(NoticeEntity e) {
        return new Notice(e.getId(), e.getTitle(), e.getContent(), Boolean.TRUE.equals(e.getPinned()), e.getStartAt(), e.getEndAt(), Boolean.TRUE.equals(e.getEnabled()));
    }
}
