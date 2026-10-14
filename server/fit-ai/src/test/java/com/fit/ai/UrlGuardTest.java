package com.fit.ai;

import com.fit.ai.internal.UrlGuard;
import com.fit.common.error.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertThrows;

/** SSRF：后台填写的服务商地址不能指向内网 */
class UrlGuardTest {
    @Test
    void rejectsUnsafeTargets() {
        for (String u : new String[]{"http://api.deepseek.com", "https://127.0.0.1/v1", "https://10.0.0.5", "https://[::1]/x", "https://localhost/v1",
                "https://metadata.google.internal", "https://user:pw@api.deepseek.com", "ftp://x.com", "not a url"}) {
            assertThrows(BizException.class, () -> UrlGuard.check(u), u);
        }
    }
}
