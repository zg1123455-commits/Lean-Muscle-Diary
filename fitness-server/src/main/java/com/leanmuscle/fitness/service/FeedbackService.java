package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.FeedbackHandleDTO;
import com.leanmuscle.fitness.dto.app.FeedbackDTO;
import com.leanmuscle.fitness.vo.admin.FeedbackVO;

/** 意见反馈 */
public interface FeedbackService {
    /** 小程序提交，返回反馈 ID */
    String submit(long userId, FeedbackDTO dto);

    /** 后台分页；status 为空查全部 */
    PageResult<FeedbackVO> page(Integer status, int page, int size);

    void handle(long id, FeedbackHandleDTO dto, long operatorId);

    /** 注销时删除 */
    void deleteByUser(long userId);
}
