package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.common.constant.UserStatus;
import com.leanmuscle.fitness.service.*;
import com.leanmuscle.fitness.vo.admin.DashboardVO;
import com.leanmuscle.fitness.vo.admin.UserOverviewVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {
    private final UserService userService;
    private final AiConfigService aiConfigService;
    private final WorkoutService workoutService;
    private final MealService mealService;
    private final BodyService bodyService;

    @Override
    public DashboardVO overview() {
        return new DashboardVO(
                userService.count(null),
                userService.count(UserStatus.BANNED),
                userService.count(UserStatus.DELETING),
                userService.countLoginSince(LocalDate.now().atStartOfDay()),
                userService.countLoginSince(LocalDate.now().minusDays(6).atStartOfDay()),
                aiConfigService.todayStats());
    }

    @Override
    public UserOverviewVO userOverview(long userId) {
        return new UserOverviewVO(workoutService.summary(userId), mealService.summary(userId), bodyService.summary(userId));
    }
}
