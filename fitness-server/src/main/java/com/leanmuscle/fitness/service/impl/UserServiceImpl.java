package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.client.wechat.WeChatClient;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.constant.FilePurpose;
import com.leanmuscle.fitness.common.crypto.CryptoService;
import com.leanmuscle.fitness.common.constant.UserStatus;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.app.ProfileUpdateDTO;
import com.leanmuscle.fitness.entity.AppUser;
import com.leanmuscle.fitness.mapper.AppUserMapper;
import com.leanmuscle.fitness.service.ConfigService;
import com.leanmuscle.fitness.service.FileService;
import com.leanmuscle.fitness.service.LimitService;
import com.leanmuscle.fitness.service.TokenService;
import com.leanmuscle.fitness.service.UserService;
import com.leanmuscle.fitness.vo.admin.AppUserVO;
import com.leanmuscle.fitness.vo.app.UserProfileVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {
    private final AppUserMapper appUserMapper;
    private final KvStore kv;
    private final LimitService limitService;
    private final ConfigService configService;
    private final FileService fileService;
    private final TokenService tokenService;
    private final WeChatClient weChatClient;
    private final CryptoService crypto;

    @Override
    @Transactional
    public long loginByOpenid(String openid, String unionid) {
        AppUser u = findByOpenid(openid);
        if (u == null) {
            u = new AppUser();
            u.setOpenid(openid);
            u.setUnionid(unionid);
            u.setStatus(UserStatus.NORMAL);
            u.setLastLoginAt(LocalDateTime.now());
            try {
                appUserMapper.insert(u);
            } catch (DuplicateKeyException e) { // 并发首次登录
                u = findByOpenid(openid);
            }
            return u.getId();
        }
        if (u.getStatus() == UserStatus.BANNED) throw BizException.of(ErrorCode.BANNED);
        LambdaUpdateWrapper<AppUser> up = new LambdaUpdateWrapper<AppUser>().eq(AppUser::getId, u.getId())
                .set(AppUser::getLastLoginAt, LocalDateTime.now());
        if (unionid != null) up.set(AppUser::getUnionid, unionid);
        if (u.getStatus() == UserStatus.DELETING) { // 冷静期内登录 = 撤销注销
            up.set(AppUser::getStatus, UserStatus.NORMAL).set(AppUser::getDeletionRequestedAt, null);
            log.info("用户 {} 冷静期内登录，撤销注销", u.getId());
        }
        appUserMapper.update(null, up);
        evictStatus(u.getId());
        return u.getId();
    }

    private AppUser findByOpenid(String openid) {
        return appUserMapper.selectOne(new LambdaQueryWrapper<AppUser>().eq(AppUser::getOpenid, openid));
    }

    private AppUser load(long id) {
        AppUser u = appUserMapper.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        return u;
    }

    @Override
    public void requireActive(long userId) {
        String key = statusKey(userId), st = kv.get(key);
        if (st == null) {
            AppUser u = appUserMapper.selectById(userId);
            st = String.valueOf(u == null ? UserStatus.DELETED : u.getStatus());
            kv.set(key, st, Duration.ofMinutes(5));
        }
        int s = Integer.parseInt(st);
        if (s == UserStatus.BANNED) throw BizException.of(ErrorCode.BANNED);
        if (s == UserStatus.DELETED) throw BizException.of(ErrorCode.UNAUTHORIZED);
    }

    @Override
    public String getOpenid(long userId) {
        return load(userId).getOpenid();
    }

    @Override
    public UserProfileVO getProfile(long userId) {
        AppUser u = load(userId);
        return new UserProfileVO(u.getNickname() == null ? "" : u.getNickname(),
                u.getAvatarFileId() == null ? "" : fileService.getUrl(u.getAvatarFileId()), u.getPhoneMask() == null ? "" : u.getPhoneMask());
    }

    @Override
    public void updateProfile(long userId, ProfileUpdateDTO dto) {
        AppUser u = load(userId);
        if (dto.getNickname() != null) {
            String n = dto.getNickname().strip();
            limitService.checkText("text.nickname", n);
            if (!weChatClient.textSafe(u.getOpenid(), n, 1)) throw BizException.of(ErrorCode.CONTENT_RISK);
            u.setNickname(n);
        }
        if (dto.getAvatarFileId() != null) {
            fileService.requireOwned(dto.getAvatarFileId(), userId, FilePurpose.AVATAR);
            u.setAvatarFileId(dto.getAvatarFileId());
        }
        appUserMapper.updateById(u);
    }

    @Override
    public String bindPhone(long userId, String phoneCode) {
        AppUser u = load(userId);
        String phone = weChatClient.phoneNumber(phoneCode);
        String mask = phone.length() >= 7 ? phone.substring(0, 3) + "****" + phone.substring(phone.length() - 4) : "****";
        u.setPhoneEnc(crypto.encrypt(phone));
        u.setPhoneMask(mask);
        appUserMapper.updateById(u);
        log.info("用户 {} 绑定手机号 {}", userId, mask);
        return mask;
    }

    @Override
    public LocalDateTime requestDeletion(long userId) {
        AppUser u = load(userId);
        if (u.getStatus() != UserStatus.DELETING) {
            u.setStatus(UserStatus.DELETING);
            u.setDeletionRequestedAt(LocalDateTime.now());
            appUserMapper.updateById(u);
            evictStatus(userId);
        }
        return u.getDeletionRequestedAt().plusDays(configService.get("deletion.coolingDays", Integer.class, 7));
    }

    @Override
    public PageResult<AppUserVO> page(int page, int size, String keyword, Integer status) {
        LambdaQueryWrapper<AppUser> q = new LambdaQueryWrapper<AppUser>().orderByDesc(AppUser::getId);
        if (status != null) q.eq(AppUser::getStatus, status);
        if (keyword != null && !keyword.isBlank()) {
            String k = keyword.strip();
            if (k.matches("\\d{1,19}")) q.and(w -> w.eq(AppUser::getId, Long.parseLong(k)).or().like(AppUser::getNickname, k));
            else q.like(AppUser::getNickname, k);
        }
        Page<AppUser> p = appUserMapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(UserServiceImpl::toAdminVO).toList());
    }

    @Override
    public void setStatus(long userId, int status) {
        if (status != UserStatus.NORMAL && status != UserStatus.BANNED) throw new BizException(ErrorCode.BAD_REQUEST, "只能封禁或解封");
        AppUser u = load(userId);
        u.setStatus(status);
        appUserMapper.updateById(u);
        evictStatus(userId);
        if (status == UserStatus.BANNED) tokenService.kickAll(userId);
    }

    @Override
    public long count(Integer status) {
        return appUserMapper.selectCount(status == null ? null : new LambdaQueryWrapper<AppUser>().eq(AppUser::getStatus, status));
    }

    @Override
    public long countLoginSince(LocalDateTime since) {
        return appUserMapper.selectCount(new LambdaQueryWrapper<AppUser>().ge(AppUser::getLastLoginAt, since));
    }

    private static String statusKey(long userId) {
        return "user:st:" + userId;
    }

    private void evictStatus(long userId) {
        kv.delete(statusKey(userId));
    }

    /** 后台列表：openid 只露出末 6 位 */
    private static AppUserVO toAdminVO(AppUser u) {
        String o = u.getOpenid();
        String tail = o == null || o.length() < 6 ? "" : "…" + o.substring(o.length() - 6);
        return new AppUserVO(u.getId(), tail, u.getNickname(), u.getAvatarFileId(), u.getPhoneMask(), u.getStatus(), u.getCreatedAt(), u.getLastLoginAt(), u.getDeletionRequestedAt());
    }
}
