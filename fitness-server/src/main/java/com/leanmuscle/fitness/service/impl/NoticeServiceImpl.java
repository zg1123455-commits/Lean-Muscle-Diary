package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.NoticeDTO;
import com.leanmuscle.fitness.entity.Notice;
import com.leanmuscle.fitness.mapper.NoticeMapper;
import com.leanmuscle.fitness.service.NoticeService;
import com.leanmuscle.fitness.vo.app.NoticeVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NoticeServiceImpl implements NoticeService {
    private final NoticeMapper noticeMapper;

    @Override
    public List<NoticeVO> listActive() {
        LocalDateTime now = LocalDateTime.now();
        return noticeMapper.selectList(new LambdaQueryWrapper<Notice>().eq(Notice::getEnabled, true).le(Notice::getStartAt, now)
                        .and(w -> w.isNull(Notice::getEndAt).or().gt(Notice::getEndAt, now))
                        .orderByDesc(Notice::getPinned).orderByDesc(Notice::getStartAt).last("limit 20"))
                .stream().map(NoticeServiceImpl::toVO).toList();
    }

    @Override
    public PageResult<NoticeVO> page(int page, int size) {
        Page<Notice> p = noticeMapper.selectPage(Page.of(page, Math.min(size, 100)), new LambdaQueryWrapper<Notice>().orderByDesc(Notice::getId));
        return PageResult.of(p, p.getRecords().stream().map(NoticeServiceImpl::toVO).toList());
    }

    @Override
    public NoticeVO save(NoticeDTO dto, long operatorId) {
        if (dto.getTitle() == null || dto.getTitle().isBlank() || dto.getTitle().length() > 64) throw new BizException(ErrorCode.BAD_REQUEST, "标题 1–64 字");
        if (dto.getContent() == null || dto.getContent().length() > 5000) throw new BizException(ErrorCode.BAD_REQUEST, "内容最多 5000 字");
        if (dto.getEndAt() != null && dto.getStartAt() != null && !dto.getEndAt().isAfter(dto.getStartAt())) throw new BizException(ErrorCode.BAD_REQUEST, "结束时间要晚于开始时间");
        Notice e = dto.getId() == null ? new Notice() : noticeMapper.selectById(dto.getId());
        if (e == null) throw BizException.of(ErrorCode.NOT_FOUND);
        e.setTitle(dto.getTitle().strip());
        e.setContent(dto.getContent());
        e.setPinned(dto.isPinned());
        e.setStartAt(dto.getStartAt() == null ? LocalDateTime.now().withNano(0) : dto.getStartAt()); // DATETIME 不带小数秒，会四舍五入到下一秒
        e.setEndAt(dto.getEndAt());
        e.setEnabled(dto.isEnabled());
        e.setUpdatedBy(operatorId);
        if (dto.getId() == null) noticeMapper.insert(e);
        else {
            noticeMapper.updateById(e);
            if (e.getEndAt() == null) // 结束时间可以清空
                noticeMapper.update(null, new LambdaUpdateWrapper<Notice>().eq(Notice::getId, e.getId()).set(Notice::getEndAt, null));
        }
        return toVO(e);
    }

    @Override
    public void delete(long id) {
        noticeMapper.deleteById(id);
    }

    private static NoticeVO toVO(Notice e) {
        return new NoticeVO(e.getId(), e.getTitle(), e.getContent(), Boolean.TRUE.equals(e.getPinned()), e.getStartAt(), e.getEndAt(), Boolean.TRUE.equals(e.getEnabled()));
    }
}
