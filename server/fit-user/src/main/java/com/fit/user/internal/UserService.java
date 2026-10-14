package com.fit.user.internal;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fit.common.data.PageResult;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.event.EventBus;
import com.fit.common.event.UserDeletedEvent;
import com.fit.common.limits.Limits;
import com.fit.config.api.ConfigApi;
import com.fit.file.api.FileApi;
import com.fit.user.api.UserApi;
import com.fit.wx.api.WxApi;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import com.fit.common.kv.KvStore;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class UserService implements UserApi {
    private static final Logger log = LoggerFactory.getLogger(UserService.class);
    private final AppUserMapper mapper;
    private final KvStore kv;
    private final Limits limits;
    private final ConfigApi config;
    private final FileApi files;
    private final WxApi wx;
    private final EventBus events;

    public UserService(AppUserMapper mapper, KvStore kv, Limits limits, ConfigApi config, FileApi files, WxApi wx, EventBus events) {
        this.mapper = mapper;
        this.kv = kv;
        this.limits = limits;
        this.config = config;
        this.files = files;
        this.wx = wx;
        this.events = events;
    }

    @Override
    @Transactional
    public UserInfo loginByOpenid(String openid, String unionid) {
        AppUser u = mapper.selectOne(new LambdaQueryWrapper<AppUser>().eq(AppUser::getOpenid, openid));
        if (u == null) {
            u = new AppUser();
            u.setOpenid(openid);
            u.setUnionid(unionid);
            u.setStatus(NORMAL);
            u.setLastLoginAt(LocalDateTime.now());
            try {
                mapper.insert(u);
            } catch (DuplicateKeyException e) { // 并发首次登录
                u = mapper.selectOne(new LambdaQueryWrapper<AppUser>().eq(AppUser::getOpenid, openid));
            }
            return info(u);
        }
        if (u.getStatus() == BANNED) throw BizException.of(ErrorCode.BANNED);
        if (u.getStatus() == DELETING) { // 冷静期内登录 = 撤销注销
            u.setStatus(NORMAL);
            u.setDeletionRequestedAt(null);
            log.info("用户 {} 冷静期内登录，撤销注销", u.getId());
        }
        u.setLastLoginAt(LocalDateTime.now());
        if (unionid != null) u.setUnionid(unionid);
        mapper.updateById(u);
        evict(u.getId());
        return info(u);
    }

    @Override
    public UserInfo get(long id) {
        AppUser u = mapper.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        return info(u);
    }

    @Override
    public void requireActive(long id) {
        String key = "user:st:" + id, st = kv.get(key);
        if (st == null) {
            AppUser u = mapper.selectById(id);
            st = String.valueOf(u == null ? DELETED : u.getStatus());
            kv.set(key, st, Duration.ofMinutes(5));
        }
        int s = Integer.parseInt(st);
        if (s == BANNED) throw BizException.of(ErrorCode.BANNED);
        if (s == DELETED) throw BizException.of(ErrorCode.UNAUTHORIZED);
    }

    @Override
    public String openidOf(long id) {
        return get(id).openid();
    }

    public void updateProfile(long id, String nickname, String avatarFileId) {
        AppUser u = mapper.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (nickname != null) {
            String n = nickname.strip();
            limits.checkText("text.nickname", n);
            if (!wx.textSafe(u.getOpenid(), n, 1)) throw BizException.of(ErrorCode.CONTENT_RISK);
            u.setNickname(n);
        }
        if (avatarFileId != null) {
            files.requireOwned(avatarFileId, id, "avatar");
            u.setAvatarFileId(avatarFileId);
        }
        mapper.updateById(u);
    }

    public LocalDateTime requestDeletion(long id) {
        AppUser u = mapper.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (u.getStatus() != DELETING) {
            u.setStatus(DELETING);
            u.setDeletionRequestedAt(LocalDateTime.now());
            mapper.updateById(u);
            evict(id);
        }
        return u.getDeletionRequestedAt().plusDays(coolingDays());
    }

    private int coolingDays() {
        return config.get("deletion.coolingDays", Integer.class, 7);
    }

    /** 每天 03:30 清理冷静期已过的账号：先通知各模块删数据，再把账号匿名化（保留 ID 供审计） */
    @Scheduled(cron = "0 30 3 * * *")
    public void purgeDeleted() {
        if (!kv.setIfAbsent("lock:user-purge", "1", Duration.ofMinutes(30))) return;
        try {
            LocalDateTime cut = LocalDateTime.now().minusDays(coolingDays());
            List<AppUser> due = mapper.selectList(new LambdaQueryWrapper<AppUser>().eq(AppUser::getStatus, DELETING).lt(AppUser::getDeletionRequestedAt, cut).last("limit 500"));
            for (AppUser u : due) {
                events.publish(new UserDeletedEvent(u.getId()));
                u.setStatus(DELETED);
                u.setOpenid("deleted:" + u.getId());
                u.setUnionid(null);
                u.setNickname(null);
                u.setAvatarFileId(null);
                mapper.updateById(u);
                evict(u.getId());
                log.info("用户 {} 注销完成，数据已删除", u.getId());
            }
        } finally {
            kv.delete("lock:user-purge");
        }
    }

    @Override
    public PageResult<UserInfo> page(int page, int size, String keyword, Integer status) {
        LambdaQueryWrapper<AppUser> q = new LambdaQueryWrapper<AppUser>().orderByDesc(AppUser::getId);
        if (status != null) q.eq(AppUser::getStatus, status);
        if (keyword != null && !keyword.isBlank()) {
            String k = keyword.strip();
            if (k.matches("\\d{1,19}")) q.and(w -> w.eq(AppUser::getId, Long.parseLong(k)).or().like(AppUser::getNickname, k));
            else q.like(AppUser::getNickname, k);
        }
        Page<AppUser> p = mapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(UserService::info).toList());
    }

    @Override
    public void setStatus(long id, int status, long operatorId) {
        if (status != NORMAL && status != BANNED) throw new BizException(ErrorCode.BAD_REQUEST, "只能封禁或解封");
        AppUser u = mapper.selectById(id);
        if (u == null) throw BizException.of(ErrorCode.NOT_FOUND);
        u.setStatus(status);
        mapper.updateById(u);
        evict(id);
        if (status == BANNED) kv.publish("user:kick", String.valueOf(id));
    }

    @Override
    public long count(Integer status) {
        return mapper.selectCount(status == null ? null : new LambdaQueryWrapper<AppUser>().eq(AppUser::getStatus, status));
    }

    @Override
    public long countLoginSince(LocalDateTime since) {
        return mapper.selectCount(new LambdaQueryWrapper<AppUser>().ge(AppUser::getLastLoginAt, since));
    }

    private void evict(Long id) {
        kv.delete("user:st:" + id);
    }

    private static UserInfo info(AppUser u) {
        return new UserInfo(u.getId(), u.getOpenid(), u.getNickname(), u.getAvatarFileId(), u.getStatus(), u.getCreatedAt(), u.getLastLoginAt(), u.getDeletionRequestedAt());
    }
}
