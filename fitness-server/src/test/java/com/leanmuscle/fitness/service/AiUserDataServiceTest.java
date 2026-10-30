package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.BodyDayDTO;
import com.leanmuscle.fitness.dto.app.MealDTO;
import com.leanmuscle.fitness.dto.app.WorkoutDTO;
import com.leanmuscle.fitness.service.impl.AiUserDataServiceImpl;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** AI 用的本人记录：只按传入的 userId 查询，别人的数据不会出现；不需要记录的场景不查库 */
class AiUserDataServiceTest {
    private final WorkoutService workouts = mock(WorkoutService.class);
    private final MealService meals = mock(MealService.class);
    private final BodyService body = mock(BodyService.class);
    private final ConfigService config = mock(ConfigService.class);
    private final AiUserDataService svc = new AiUserDataServiceImpl(workouts, meals, body, config);

    AiUserDataServiceTest() {
        when(config.get("ai.dataDays", Integer.class, 28)).thenReturn(28);
        LocalDate d = LocalDate.now();
        when(workouts.list(eq(1L), anyInt())).thenReturn(List.of(new WorkoutDTO("1", "c1", d, "推", 0, 300, 50,
                List.of(new WorkoutDTO.Exercise("卧推", 6, 10, true, List.of(new WorkoutDTO.SetItem(40, 8, "ok"), new WorkoutDTO.SetItem(42.5, 6, "hard")))))));
        when(meals.list(eq(1L), anyInt())).thenReturn(List.of(new MealDTO("1", "m1", d, "午餐", "鸡胸饭", 40, 650, "AI 估算", null, null, null)));
        BodyDayDTO b = new BodyDayDTO();
        b.setDate(d);
        b.setWeight(70.5);
        when(body.list(eq(1L), anyInt())).thenReturn(List.of(b));
        // 另一个用户的数据
        when(workouts.list(eq(2L), anyInt())).thenReturn(List.of(new WorkoutDTO("9", "c9", d, "腿", 0, 0, 0,
                List.of(new WorkoutDTO.Exercise("别人的深蹲", 6, 10, true, List.of(new WorkoutDTO.SetItem(200, 1, "ok")))))));
    }

    @Test
    void onlyOwnRecords() {
        String s = svc.contextFor(1L, "chat");
        assertNotNull(s);
        assertTrue(s.contains("卧推 40×8,42.5×6"), s);
        assertTrue(s.contains("蛋白质 40 g"), s);
        assertTrue(s.contains("体重 70.5 kg"), s);
        assertFalse(s.contains("别人的深蹲"));
        verify(workouts, never()).list(eq(2L), anyInt());
        verify(meals, never()).list(eq(2L), anyInt());
        verify(body, never()).list(eq(2L), anyInt());
    }

    @Test
    void scenesWithoutHistoryDoNotQuery() {
        assertNull(svc.contextFor(1L, "meal_photo"));
        assertNull(svc.contextFor(1L, "ping"));
        assertNull(svc.contextFor(1L, "health_read"));
        verify(workouts, never()).list(anyLong(), anyInt());
    }

    @Test
    void noRecordsGivesNull() {
        assertNull(svc.contextFor(3L, "chat"));
    }
}
