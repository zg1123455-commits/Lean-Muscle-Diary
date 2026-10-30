package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.constant.UserStatus;
import com.leanmuscle.fitness.entity.AppUser;
import com.leanmuscle.fitness.mapper.AppUserMapper;
import com.leanmuscle.fitness.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class AccountDeletionServiceImpl implements AccountDeletionService {
    private final AppUserMapper appUserMapper;
    private final KvStore kv;
    private final ConfigService configService;
    private final WorkoutService workoutService;
    private final MealService mealService;
    private final BodyService bodyService;
    private final SnapshotService snapshotService;
    private final FileService fileService;
    private final AiChatService aiChatService;
    private final PrivacyService privacyService;
    private final FeedbackService feedbackService;
    private final DiaryService diaryService;

    /** 每天 03:30 执行；多实例时用 Redis 锁保证只有一个实例在跑 */
    @Override
    @Scheduled(cron = "0 30 3 * * *")
    public void purgeExpiredAccounts() {
        if (!kv.setIfAbsent("lock:user-purge", "1", Duration.ofMinutes(30))) return;
        try {
            int coolingDays = configService.get("deletion.coolingDays", Integer.class, 7);
            LocalDateTime cut = LocalDateTime.now().minusDays(coolingDays);
            List<AppUser> due = appUserMapper.selectList(new LambdaQueryWrapper<AppUser>()
                    .eq(AppUser::getStatus, UserStatus.DELETING).lt(AppUser::getDeletionRequestedAt, cut).last("limit 500"));
            for (AppUser u : due) purgeAccount(u);
        } finally {
            kv.delete("lock:user-purge");
        }
    }

    private void purgeAccount(AppUser u) {
        long id = u.getId();
        workoutService.deleteByUser(id);
        mealService.deleteByUser(id);
        bodyService.deleteByUser(id);
        snapshotService.deleteByUser(id);
        fileService.deleteByUser(id);
        aiChatService.deleteLogsByUser(id);
        feedbackService.deleteByUser(id);
        diaryService.deleteByUser(id);
        privacyService.anonymizeUser(id);
        // 匿名化：updateById 会跳过 null 字段，所以用 UpdateWrapper 显式置空
        appUserMapper.update(null, new LambdaUpdateWrapper<AppUser>().eq(AppUser::getId, id)
                .set(AppUser::getStatus, UserStatus.DELETED).set(AppUser::getOpenid, "deleted:" + id)
                .set(AppUser::getUnionid, null).set(AppUser::getNickname, null).set(AppUser::getAvatarFileId, null));
        kv.delete("user:st:" + id);
        log.info("用户 {} 注销完成，数据已删除", id);
    }
}
