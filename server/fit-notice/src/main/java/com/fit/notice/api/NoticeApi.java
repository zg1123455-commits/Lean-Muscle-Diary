package com.fit.notice.api;

import com.fit.common.data.PageResult;

import java.time.LocalDateTime;
import java.util.List;

/** 站内公告 */
public interface NoticeApi {
    List<Notice> active();

    PageResult<Notice> page(int page, int size);

    Notice save(Notice n, long operatorId);

    void delete(long id);

    record Notice(Long id, String title, String content, boolean pinned, LocalDateTime startAt, LocalDateTime endAt, boolean enabled) {}
}
