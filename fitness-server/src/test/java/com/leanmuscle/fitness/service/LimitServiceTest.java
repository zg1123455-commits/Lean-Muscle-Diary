package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.service.impl.LimitServiceImpl;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** 边界值：含边界、超出、NaN、按字符数计长度 */
class LimitServiceTest {
    private final LimitService svc;

    LimitServiceTest() {
        ConfigService config = mock(ConfigService.class);
        when(config.get("limits")).thenReturn("{\"body.weight\":{\"min\":20,\"max\":300},\"text.chat\":{\"maxLen\":5},\"file.ai\":{\"maxBytes\":100}}");
        svc = new LimitServiceImpl(config);
    }

    @Test
    void numberBoundsIncludingEdges() {
        svc.checkNumber("body.weight", 20);
        svc.checkNumber("body.weight", 300);
        BizException e = assertThrows(BizException.class, () -> svc.checkNumber("body.weight", 300.1));
        assertEquals(ErrorCode.OUT_OF_RANGE, e.code());
        assertThrows(BizException.class, () -> svc.checkNumber("body.weight", 19.9));
        assertThrows(BizException.class, () -> svc.checkNumber("body.weight", Double.NaN));
        svc.checkNumber("unknown.key", 1e9); // 没登记的键不限制数值
    }

    @Test
    void textLengthCountsCharactersNotBytes() {
        svc.checkText("text.chat", "卧推四十");
        svc.checkText("text.chat", "😀😀😀😀😀");
        assertThrows(BizException.class, () -> svc.checkText("text.chat", "123456"));
    }

    @Test
    void maxAndPublicLimits() {
        assertEquals(100, svc.max("file.ai", 5));
        assertEquals(7, svc.max("nope", 7));
        Map<String, Object> pub = svc.publicLimits();
        assertTrue(pub.containsKey("body.weight"));
    }
}
