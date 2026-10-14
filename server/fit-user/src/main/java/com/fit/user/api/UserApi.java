package com.fit.user.api;

import com.fit.common.data.PageResult;

import java.time.LocalDateTime;

/** 用户模块对外接口 */
public interface UserApi {
    int NORMAL = 0, BANNED = 1, DELETING = 2, DELETED = 3;

    /** 微信登录时调用：不存在则建号；处于注销冷静期的账号登录即撤销注销 */
    UserInfo loginByOpenid(String openid, String unionid);

    UserInfo get(long id);

    /** 封禁 / 已注销时抛异常（鉴权过滤器调用，带短缓存） */
    void requireActive(long id);

    String openidOf(long id);

    PageResult<UserInfo> page(int page, int size, String keyword, Integer status);

    void setStatus(long id, int status, long operatorId);

    long count(Integer status);

    long countLoginSince(LocalDateTime since);

    record UserInfo(long id, String openid, String nickname, String avatarFileId, int status, LocalDateTime createdAt,
                    LocalDateTime lastLoginAt, LocalDateTime deletionRequestedAt) {}
}
