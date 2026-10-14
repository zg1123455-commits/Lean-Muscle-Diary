package com.fit.config;

import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.config.internal.ConfigCache;
import com.fit.config.internal.ConfigService;
import com.fit.config.internal.SysConfig;
import com.fit.config.internal.SysConfigMapper;
import org.junit.jupiter.api.Test;


import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class LimitsTest {
    private final ConfigService svc;

    LimitsTest() {
        SysConfigMapper mapper = mock(SysConfigMapper.class);
        SysConfig c = new SysConfig();
        c.setCfgKey("limits");
        c.setCfgValue("{\"body.weight\":{\"min\":20,\"max\":300},\"text.chat\":{\"maxLen\":5},\"file.ai\":{\"maxBytes\":100}}");
        when(mapper.selectById("limits")).thenReturn(c);
        svc = new ConfigService(mapper, new ConfigCache(new com.fit.common.kv.MemoryKvStore()));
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
