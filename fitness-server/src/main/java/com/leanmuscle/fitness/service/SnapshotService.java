package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.app.SnapshotVO;

/** 用户数据整体备份：AES-GCM 加密后存库（数据库被拖走也看不到明文健康数据） */
public interface SnapshotService {
    void push(long userId, int version, String data);

    /** 没有备份返回 null */
    SnapshotVO pull(long userId);

    void deleteByUser(long userId);
}
