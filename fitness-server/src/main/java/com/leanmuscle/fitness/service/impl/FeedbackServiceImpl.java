package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.util.RateLimiter;
import com.leanmuscle.fitness.dto.admin.FeedbackHandleDTO;
import com.leanmuscle.fitness.dto.app.FeedbackDTO;
import com.leanmuscle.fitness.entity.Feedback;
import com.leanmuscle.fitness.mapper.FeedbackMapper;
import com.leanmuscle.fitness.service.FeedbackService;
import com.leanmuscle.fitness.vo.admin.FeedbackVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FeedbackServiceImpl implements FeedbackService {
    private final FeedbackMapper feedbackMapper;
    private final RateLimiter rateLimiter;

    @Override
    public String submit(long userId, FeedbackDTO dto) {
        // 每人每小时最多 5 条
        if (!rateLimiter.tryAcquire("feedback:" + userId, 5, 3600)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
        Feedback e = new Feedback();
        e.setUserId(userId);
        e.setContent(dto.getContent().strip());
        e.setContact(dto.getContact() == null || dto.getContact().isBlank() ? null : dto.getContact().strip());
        e.setOpLog(dto.getOpLog() == null || dto.getOpLog().isEmpty() ? null : String.join("\n", dto.getOpLog()));
        e.setAppVersion(dto.getAppVersion());
        e.setStatus(0);
        feedbackMapper.insert(e);
        return String.valueOf(e.getId());
    }

    @Override
    public PageResult<FeedbackVO> page(Integer status, int page, int size) {
        Page<Feedback> p = feedbackMapper.selectPage(Page.of(page, Math.min(size, 100)),
                new LambdaQueryWrapper<Feedback>().eq(status != null, Feedback::getStatus, status).orderByDesc(Feedback::getId));
        return PageResult.of(p, p.getRecords().stream().map(FeedbackServiceImpl::toVO).toList());
    }

    @Override
    public void handle(long id, FeedbackHandleDTO dto, long operatorId) {
        int n = feedbackMapper.update(null, new LambdaUpdateWrapper<Feedback>().eq(Feedback::getId, id)
                .set(Feedback::getStatus, dto.isDone() ? 1 : 0).set(Feedback::getRemark, dto.getRemark()).set(Feedback::getHandledBy, operatorId));
        if (n == 0) throw BizException.of(ErrorCode.NOT_FOUND);
    }

    @Override
    public void deleteByUser(long userId) {
        feedbackMapper.delete(new LambdaQueryWrapper<Feedback>().eq(Feedback::getUserId, userId));
    }

    private static FeedbackVO toVO(Feedback e) {
        List<String> log = e.getOpLog() == null ? List.of() : Arrays.asList(e.getOpLog().split("\n"));
        return new FeedbackVO(e.getId(), e.getUserId(), e.getContent(), e.getContact(), log, e.getAppVersion(),
                e.getStatus() == null ? 0 : e.getStatus(), e.getRemark(), e.getCreatedAt());
    }
}
