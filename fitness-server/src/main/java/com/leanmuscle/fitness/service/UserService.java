package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.app.ProfileUpdateDTO;
import com.leanmuscle.fitness.vo.admin.AppUserVO;
import com.leanmuscle.fitness.vo.app.UserProfileVO;

import java.time.LocalDateTime;

/** 小程序用户 */
public interface UserService {

    /** 微信登录时调用：不存在则建号；冷静期内登录即撤销注销；已封禁抛异常。返回用户 ID */
    long loginByOpenid(String openid, String unionid);

    /** 已封禁 / 已注销时抛异常（鉴权过滤器每个请求都调，带 5 分钟缓存） */
    void requireActive(long userId);

    String getOpenid(long userId);

    UserProfileVO getProfile(long userId);

    void updateProfile(long userId, ProfileUpdateDTO dto);

    /** 手机号快捷登录：用 getPhoneNumber 的 code 向微信换手机号，加密保存，返回打码号码 */
    String bindPhone(long userId, String phoneCode);

    /** 申请注销：进入冷静期，返回数据删除时间 */
    LocalDateTime requestDeletion(long userId);

    // ── 后台 ──
    PageResult<AppUserVO> page(int page, int size, String keyword, Integer status);

    /** 封禁（同时踢下线）/ 解封 */
    void setStatus(long userId, int status);

    long count(Integer status);

    long countLoginSince(LocalDateTime since);
}
