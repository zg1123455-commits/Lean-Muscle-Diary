package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.NoticeDTO;
import com.leanmuscle.fitness.vo.app.NoticeVO;

import java.util.List;

/** 站内公告 */
public interface NoticeService {
    /** 当前有效的公告（小程序） */
    List<NoticeVO> listActive();

    PageResult<NoticeVO> page(int page, int size);

    NoticeVO save(NoticeDTO dto, long operatorId);

    void delete(long id);
}
